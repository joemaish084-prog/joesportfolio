drop policy "Contributors read assigned tasks" on public.tasks;
drop trigger check_task_assignee on public.tasks;
drop function public.hub_check_task_assignee();
drop function public.hub_task_assignees();
drop function public.hub_update_task_progress(uuid,text,jsonb);
alter table public.tasks drop column assigned_to;

-- Downgrading must not grant a contributor broader access.
update public.hub_team_members set role = 'editor', active = false, updated_at = now() where role = 'contributor';
alter table public.hub_team_members drop constraint hub_team_members_role_check,
  add constraint hub_team_members_role_check check (role in ('admin', 'editor'));

create or replace function public.hub_can_work()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_hub_admin() or exists (
    select 1 from public.hub_team_members where user_id = auth.uid() and active
  )
$$;

create or replace function public.hub_my_access()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'role', case when public.is_hub_admin() then 'admin' else m.role end,
    'full_name', coalesce(m.full_name, ''), 'job_title', coalesce(m.job_title, ''),
    'phone', coalesce(m.phone, '')
  ) from auth.users u left join public.hub_team_members m on m.user_id = u.id
  where u.id = auth.uid() and public.hub_can_work()
$$;

create or replace function public.hub_save_member(_email text, _full_name text, _job_title text, _phone text, _role text, _active boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  perform pg_advisory_xact_lock(741104);
  if not public.is_hub_admin() then raise exception 'Only admins can manage the team'; end if;
  if _role is null or _role not in ('admin', 'editor') or _active is null then raise exception 'Invalid role or status'; end if;
  if coalesce(length(btrim(_full_name)), 0) = 0 then raise exception 'Enter a full name'; end if;
  select id into target from auth.users where lower(email) = lower(btrim(_email));
  if target is null then raise exception 'Create or invite this login first'; end if;
  if exists (select 1 from public.user_roles where user_id = target and role = 'admin') then
    if _role <> 'admin' or not _active then raise exception 'Original admins must retain access'; end if;
  end if;
  if target = auth.uid() and (not _active or _role <> 'admin') then raise exception 'You cannot remove your own admin access'; end if;
  insert into public.hub_team_members(user_id, full_name, job_title, phone, role, active)
    values(target, btrim(_full_name), btrim(coalesce(_job_title, '')), btrim(coalesce(_phone, '')), _role, _active)
  on conflict (user_id) do update set full_name = excluded.full_name, job_title = excluded.job_title,
    phone = excluded.phone, role = excluded.role, active = excluded.active, updated_at = now();
  return target;
end $$;

create or replace function public.hub_save_profile(_full_name text, _job_title text, _phone text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.hub_can_work() then raise exception 'No hub access'; end if;
  if coalesce(length(btrim(_full_name)), 0) = 0 then raise exception 'Enter a full name'; end if;
  insert into public.hub_team_members(user_id, full_name, job_title, phone, role)
    values(auth.uid(), btrim(_full_name), btrim(coalesce(_job_title, '')), btrim(coalesce(_phone, '')),
      case when public.is_hub_admin() then 'admin' else 'editor' end)
  on conflict (user_id) do update set full_name = excluded.full_name, job_title = excluded.job_title,
    phone = excluded.phone, updated_at = now();
end $$;
