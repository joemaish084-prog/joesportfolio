drop policy "Contributors read wins" on public.hub_wins;

-- Member sections are intentionally left as they are, so rollback never restores
-- finance grants. Under the old hub_has_section a null list meant every section,
-- finance included, so editors saved with null since the migration (where null
-- meant every section except finance) get the explicit list before it returns.
update public.hub_team_members
set sections = array['tasks','clients','onboarding','pipeline','documents','reports','calendar','achievements']
where role = 'editor' and sections is null;

alter table public.hub_team_members drop constraint hub_sections_valid;
alter table public.hub_team_members add constraint hub_sections_valid check (
  sections <@ array['tasks','clients','onboarding','pipeline','documents','reports','finance','calendar','achievements']::text[]
    and array_position(sections, null) is null
);

create or replace function public.hub_has_section(_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_hub_admin() or exists (
    select 1 from public.hub_team_members m where m.user_id = auth.uid() and m.active and (
      (m.role = 'editor' and (m.sections is null or _section = any(m.sections)))
      or (m.role = 'contributor' and _section in ('tasks', 'achievements'))
    )
  )
$$;

create or replace function public.hub_save_member(_email text, _full_name text, _job_title text, _phone text, _role text, _active boolean, _sections text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if not public.is_hub_admin() then raise exception 'Only admins can manage the team'; end if;
  if _sections is not null and not (_sections <@ array['tasks','clients','onboarding','pipeline','documents','reports','finance','calendar','achievements']::text[])
    then raise exception 'Invalid hub sections'; end if;
  if array_position(_sections, null) is not null then raise exception 'Invalid hub sections'; end if;
  target := public.hub_save_member(_email, _full_name, _job_title, _phone, _role, _active);
  update public.hub_team_members set sections = _sections where user_id = target;
  return target;
end $$;
