drop policy "Allocated section" on public.clients;

drop policy "Allocated section" on public.client_kpis;
drop policy "Allocated KPI insert" on public.client_kpis;
drop policy "Allocated KPI update" on public.client_kpis;
drop policy "Allocated KPI delete" on public.client_kpis;

drop policy "Allocated section" on public.client_types;

drop policy "Allocated section" on public.onboarding_items;

drop policy "Allocated section" on public.onboarding_templates;

drop policy "Allocated section" on public.tasks;

drop policy "Allocated section" on public.documents;

drop policy "Allocated section" on public.work_log;

drop policy "Allocated section" on public.reports;

drop policy "Allocated section" on public.report_metrics;

drop policy "Allocated section" on public.invoices;

drop policy "Allocated section" on public.payments;

drop policy "Allocated section" on public.expenses;

drop policy "Allocated section" on public.leads;

drop policy "Allocated business settings" on public.hub_settings;

drop policy "Allocated document storage" on storage.objects;

drop function public.hub_client_directory();

drop function public.hub_save_member(text,text,text,text,text,boolean,text[]);

drop function public.hub_team_list();

create or replace function public.hub_team_list()
returns table(user_id uuid, email text, full_name text, job_title text, phone text, role text, active boolean, legacy_admin boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_hub_admin() then raise exception 'Only admins can manage the team'; end if;
  return query select u.id, u.email::text, coalesce(m.full_name, ''), coalesce(m.job_title, ''), coalesce(m.phone, ''),
    case when r.user_id is not null then 'admin' else m.role end,
    case when r.user_id is not null then true else m.active end, r.user_id is not null
  from auth.users u
  left join public.hub_team_members m on m.user_id = u.id
  left join public.user_roles r on r.user_id = u.id and r.role = 'admin'
  where m.user_id is not null or r.user_id is not null
  order by coalesce(nullif(m.full_name, ''), u.email);
end $$;

revoke all on function public.hub_team_list() from public, anon;

grant execute on function public.hub_team_list() to authenticated;

create or replace function public.hub_my_access()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'role', case when public.is_hub_admin() then 'admin' else m.role end,
    'full_name', coalesce(m.full_name, ''), 'job_title', coalesce(m.job_title, ''),
    'phone', coalesce(m.phone, '')
  ) from auth.users u left join public.hub_team_members m on m.user_id = u.id
  where u.id = auth.uid() and (m.active or public.is_hub_admin())
$$;

create or replace function public.hub_client_created()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  perform public.hub_apply_onboarding_template(new.id);
  return new;
end
$$;

drop function public.hub_has_section(text);

-- Disable restricted editors so rollback does not grant broader access.

update public.hub_team_members set active = false where role = 'editor' and sections is not null;

alter table public.hub_team_members drop column sections;
