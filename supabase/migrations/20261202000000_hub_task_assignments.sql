alter table public.hub_team_members drop constraint hub_team_members_role_check,
  add constraint hub_team_members_role_check check (role in ('admin', 'editor', 'contributor'));

-- Existing shared-work policies continue to cover admins and editors.
create or replace function public.hub_can_work()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_hub_admin() or exists (
    select 1 from public.hub_team_members where user_id = auth.uid() and active and role = 'editor'
  )
$$;

create or replace function public.hub_my_access()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'role', case when public.is_hub_admin() then 'admin' else m.role end,
    'full_name', coalesce(m.full_name, ''), 'job_title', coalesce(m.job_title, ''),
    'phone', coalesce(m.phone, '')
  ) from auth.users u left join public.hub_team_members m on m.user_id = u.id
  where u.id = auth.uid() and (m.active or public.is_hub_admin())
$$;

create or replace function public.hub_save_member(_email text, _full_name text, _job_title text, _phone text, _role text, _active boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  perform pg_advisory_xact_lock(741104);
  if not public.is_hub_admin() then raise exception 'Only admins can manage the team'; end if;
  if _role is null or _role not in ('admin', 'editor', 'contributor') or _active is null then raise exception 'Invalid role or status'; end if;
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
declare profile_role text := public.hub_my_access() ->> 'role';
begin
  if profile_role is null then raise exception 'No hub access'; end if;
  if coalesce(length(btrim(_full_name)), 0) = 0 then raise exception 'Enter a full name'; end if;
  insert into public.hub_team_members(user_id, full_name, job_title, phone, role)
    values(auth.uid(), btrim(_full_name), btrim(coalesce(_job_title, '')), btrim(coalesce(_phone, '')), profile_role)
  on conflict (user_id) do update set full_name = excluded.full_name, job_title = excluded.job_title,
    phone = excluded.phone, updated_at = now();
end $$;

alter table public.tasks add column assigned_to uuid references auth.users(id) on delete set null;
create index tasks_assigned_to_idx on public.tasks (assigned_to) where assigned_to is not null;

-- Only expose the names and IDs needed for assigning and filtering tasks.
create function public.hub_task_assignees()
returns table(user_id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select u.id, coalesce(nullif(m.full_name, ''), split_part(u.email, '@', 1), 'Team member')
  from auth.users u left join public.hub_team_members m on m.user_id = u.id
  where public.hub_can_work() and (m.active or public.has_role(u.id, 'admin'))
  order by 2, 1
$$;

create function public.hub_check_task_assignee()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.assigned_to is null then return new; end if;
  -- INSERT triggers fire before RLS checks. Let RLS reject unauthorized callers
  -- without revealing whether their proposed assignee belongs to the team.
  if current_setting('role', true) = 'authenticated' and not public.hub_can_work() then return new; end if;
  if tg_op = 'UPDATE' then
    if new.assigned_to is not distinct from old.assigned_to then return new; end if;
  end if;
  perform 1 from public.hub_team_members where user_id = new.assigned_to and active for share;
  if not found and not public.has_role(new.assigned_to, 'admin') then
    raise exception 'Choose an active team member';
  end if;
  return new;
end $$;

create trigger check_task_assignee before insert or update of assigned_to on public.tasks
  for each row execute function public.hub_check_task_assignee();

create policy "Contributors read assigned tasks" on public.tasks for select to authenticated
  using (assigned_to = auth.uid() and archived_at is null and exists (
    select 1 from public.hub_team_members where user_id = auth.uid() and active and role = 'contributor'
  ));

-- Keep contributors' write access confined to progress on their current assignment.
-- Apply individual checklist changes to the stored checklist so edits to other steps survive.
create function public.hub_update_task_progress(_task_id uuid, _status text, _checklist_changes jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.hub_team_members where user_id = auth.uid() and active and role = 'contributor' for share;
  if not found then raise exception 'No task contributor access'; end if;
  if _status is not null and _status not in ('todo', 'in_progress', 'review', 'done') then
    raise exception 'Choose a valid task status';
  end if;
  if _checklist_changes is null or jsonb_typeof(_checklist_changes) <> 'object' then
    raise exception 'Invalid checklist changes';
  end if;

  update public.tasks t set status = coalesce(_status, t.status), checklist = (
    select coalesce(jsonb_agg(
      case when jsonb_typeof(step.item) = 'object' and jsonb_typeof(_checklist_changes -> (step.item ->> 'id')) = 'boolean'
        then jsonb_set(step.item, '{done}', _checklist_changes -> (step.item ->> 'id'))
        else step.item end order by step.position
    ), '[]'::jsonb)
    from jsonb_array_elements(t.checklist) with ordinality as step(item, position)
  ) where t.id = _task_id and t.assigned_to = auth.uid() and t.archived_at is null;
  if not found then raise exception 'This task is no longer available to you'; end if;
end $$;

revoke all on function public.hub_task_assignees(), public.hub_update_task_progress(uuid,text,jsonb),
  public.hub_check_task_assignee() from public, anon;
grant execute on function public.hub_task_assignees(), public.hub_update_task_progress(uuid,text,jsonb) to authenticated;
