alter table public.hub_team_members add column sections text[];
alter table public.hub_team_members add constraint hub_sections_valid check (
  sections <@ array['tasks','clients','onboarding','pipeline','documents','reports','finance','calendar']::text[]
    and array_position(sections, null) is null
);

create function public.hub_has_section(_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_hub_admin() or exists (
    select 1 from public.hub_team_members m where m.user_id = auth.uid() and m.active and (
      (m.role = 'editor' and (m.sections is null or _section = any(m.sections)))
      or (m.role = 'contributor' and _section = 'tasks')
    )
  )
$$;
revoke all on function public.hub_has_section(text) from public, anon;
grant execute on function public.hub_has_section(text) to authenticated;

-- Keep the six-argument API for older deployed clients. Its updates preserve
-- section restrictions. New clients save membership and sections atomically.
create function public.hub_save_member(_email text, _full_name text, _job_title text, _phone text, _role text, _active boolean, _sections text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if not public.is_hub_admin() then raise exception 'Only admins can manage the team'; end if;
  if _sections is not null and not (_sections <@ array['tasks','clients','onboarding','pipeline','documents','reports','finance','calendar']::text[])
    then raise exception 'Invalid hub sections'; end if;
  if array_position(_sections, null) is not null then raise exception 'Invalid hub sections'; end if;
  target := public.hub_save_member(_email, _full_name, _job_title, _phone, _role, _active);
  update public.hub_team_members set sections = _sections where user_id = target;
  return target;
end $$;
revoke all on function public.hub_save_member(text,text,text,text,text,boolean,text[]) from public, anon;
grant execute on function public.hub_save_member(text,text,text,text,text,boolean,text[]) to authenticated;

create or replace function public.hub_my_access()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'role', case when public.is_hub_admin() then 'admin' else m.role end,
    'full_name', coalesce(m.full_name, ''), 'job_title', coalesce(m.job_title, ''),
    'phone', coalesce(m.phone, ''), 'sections', m.sections
  ) from auth.users u left join public.hub_team_members m on m.user_id = u.id
  where u.id = auth.uid() and (m.active or public.is_hub_admin())
$$;

drop function public.hub_team_list();
create function public.hub_team_list()
returns table(user_id uuid, email text, full_name text, job_title text, phone text, role text, active boolean, legacy_admin boolean, sections text[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_hub_admin() then raise exception 'Only admins can manage the team'; end if;
  return query select u.id, u.email::text, coalesce(m.full_name, ''), coalesce(m.job_title, ''), coalesce(m.phone, ''),
    case when r.user_id is not null then 'admin' else m.role end,
    case when r.user_id is not null then true else m.active end, r.user_id is not null, m.sections
  from auth.users u
  left join public.hub_team_members m on m.user_id = u.id
  left join public.user_roles r on r.user_id = u.id and r.role = 'admin'
  where m.user_id is not null or r.user_id is not null
  order by coalesce(nullif(m.full_name, ''), u.email);
end $$;
revoke all on function public.hub_team_list() from public, anon;
grant execute on function public.hub_team_list() to authenticated;

-- Restrictive policies also constrain existing permissive Team policies.
do $$ declare entry text[]; begin
  foreach entry slice 1 in array array[
    ['clients','clients'],
    ['onboarding_items','onboarding'], ['onboarding_templates','onboarding'],
    ['tasks','tasks'], ['documents','documents'], ['work_log','reports'],
    ['reports','reports'], ['report_metrics','reports'], ['invoices','finance'],
    ['payments','finance'], ['expenses','finance'], ['leads','pipeline']
  ] loop
    execute format('create policy "Allocated section" on public.%I as restrictive for all to authenticated using (public.hub_has_section(%L)) with check (public.hub_has_section(%L))', entry[1], entry[2], entry[2]);
  end loop;
end $$;
create policy "Allocated section" on public.client_kpis as restrictive for select to authenticated
  using (public.hub_has_section('clients') or public.hub_has_section('reports'));
create policy "Allocated KPI insert" on public.client_kpis as restrictive for insert to authenticated
  with check (public.hub_has_section('clients'));
create policy "Allocated KPI update" on public.client_kpis as restrictive for update to authenticated
  using (public.hub_has_section('clients')) with check (public.hub_has_section('clients'));
create policy "Allocated KPI delete" on public.client_kpis as restrictive for delete to authenticated
  using (public.hub_has_section('clients'));
create policy "Allocated section" on public.client_types as restrictive for all to authenticated
  using (public.hub_has_section('clients') or public.hub_has_section('pipeline') or public.hub_has_section('onboarding') or public.hub_has_section('reports'))
  with check (public.is_hub_admin());
create policy "Allocated business settings" on public.hub_settings as restrictive for select to authenticated
  using (public.hub_has_section('finance'));

create or replace function public.hub_client_created()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_setting('role', true) <> 'authenticated' or public.hub_has_section('onboarding') then
    perform public.hub_apply_onboarding_template(new.id);
  end if;
  return new;
end $$;

create policy "Allocated document storage" on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'hub-documents' or not public.hub_can_work() or public.hub_has_section('documents') or public.portal_can_read_file(name))
  with check (bucket_id <> 'hub-documents' or not public.hub_can_work() or public.hub_has_section('documents'));

-- Cross-section pickers expose only client names to staff who have work to
-- associate with a client. Contact details, fees and notes require Clients access.
create function public.hub_client_directory()
returns table(id uuid, name text, archived_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.archived_at from public.clients c
  where public.hub_can_work() and (
    public.hub_has_section('tasks') or public.hub_has_section('onboarding') or
    public.hub_has_section('documents') or public.hub_has_section('reports') or
    public.hub_has_section('finance') or public.hub_has_section('pipeline')
  ) order by c.name
$$;
revoke all on function public.hub_client_directory() from public, anon;
grant execute on function public.hub_client_directory() to authenticated;
