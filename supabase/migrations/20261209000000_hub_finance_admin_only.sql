-- Finance becomes admin-only. Existing finance grants are removed first, and
-- editors who could see every section are given an explicit list without it.
update public.hub_team_members set sections = array_remove(sections, 'finance') where 'finance' = any(sections);
update public.hub_team_members
set sections = array['tasks','clients','onboarding','pipeline','documents','reports','calendar','achievements']
where sections is null and role = 'editor';

alter table public.hub_team_members drop constraint hub_sections_valid;
alter table public.hub_team_members add constraint hub_sections_valid check (
  sections <@ array['tasks','clients','onboarding','pipeline','documents','reports','calendar','achievements']::text[]
    and array_position(sections, null) is null
);

create or replace function public.hub_has_section(_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when _section = 'finance' then public.is_hub_admin()
    else public.is_hub_admin() or exists (
      select 1 from public.hub_team_members m where m.user_id = auth.uid() and m.active and (
        (m.role = 'editor' and (m.sections is null or _section = any(m.sections)))
        or (m.role = 'contributor' and _section in ('tasks', 'achievements'))
      )
    )
  end
$$;
revoke all on function public.hub_has_section(text) from public, anon;
grant execute on function public.hub_has_section(text) to authenticated;

create or replace function public.hub_save_member(_email text, _full_name text, _job_title text, _phone text, _role text, _active boolean, _sections text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if not public.is_hub_admin() then raise exception 'Only admins can manage the team'; end if;
  if _sections is not null and not (_sections <@ array['tasks','clients','onboarding','pipeline','documents','reports','calendar','achievements']::text[])
    then raise exception 'Invalid hub sections'; end if;
  if array_position(_sections, null) is not null then raise exception 'Invalid hub sections'; end if;
  target := public.hub_save_member(_email, _full_name, _job_title, _phone, _role, _active);
  update public.hub_team_members set sections = _sections where user_id = target;
  return target;
end $$;
revoke all on function public.hub_save_member(text,text,text,text,text,boolean,text[]) from public, anon;
grant execute on function public.hub_save_member(text,text,text,text,text,boolean,text[]) to authenticated;

-- Contributors see the shared wins feed (read only); writes stay with editors and admins.
create policy "Contributors read wins" on public.hub_wins for select to authenticated
  using (public.hub_my_access() ->> 'role' = 'contributor' and public.hub_has_section('achievements'));
