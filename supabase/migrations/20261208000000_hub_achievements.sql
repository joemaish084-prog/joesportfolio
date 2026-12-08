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

create table public.hub_wins (
  id uuid primary key default gen_random_uuid(),
  title text not null check (title ~ '[^[:space:]]' and char_length(title) <= 120),
  note text check (char_length(note) <= 2000),
  credit text check (char_length(credit) <= 100),
  achieved_on date not null check (achieved_on between date '0001-01-01' and date '9999-12-31'),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index hub_wins_date_idx on public.hub_wins (achieved_on desc, created_at desc, id desc);
create trigger set_updated_at before update on public.hub_wins
  for each row execute function public.hub_set_updated_at();

alter table public.hub_wins enable row level security;
revoke all on public.hub_wins from public, anon, authenticated;
grant select, delete on public.hub_wins to authenticated;
grant insert (title, note, credit, achieved_on), update (title, note, credit, achieved_on)
  on public.hub_wins to authenticated;

create policy "Achievement editors read wins" on public.hub_wins for select to authenticated
  using (public.hub_can_work() and public.hub_has_section('achievements'));
create policy "Achievement editors log wins" on public.hub_wins for insert to authenticated
  with check (public.hub_can_work() and public.hub_has_section('achievements') and created_by = auth.uid());
create policy "Authors and admins edit wins" on public.hub_wins for update to authenticated
  using (
    public.hub_has_section('achievements') and
    (public.is_hub_admin() or (public.hub_can_work() and created_by = auth.uid()))
  )
  with check (
    public.hub_has_section('achievements') and
    (public.is_hub_admin() or (public.hub_can_work() and created_by = auth.uid()))
  );
create policy "Authors and admins remove wins" on public.hub_wins for delete to authenticated
  using (
    public.hub_has_section('achievements') and
    (public.is_hub_admin() or (public.hub_can_work() and created_by = auth.uid()))
  );

-- Source policies also filter the aggregate, including contributors' assigned-task access.
create function public.hub_achievement_totals()
returns table(metric text, total integer)
language sql stable security invoker set search_path = '' as $$
  select counts.metric, counts.total
  from (
    select 'tasks' as metric, (select count(*) from public.tasks where status = 'done')::integer as total
    where public.hub_has_section('tasks')
    union all
    select 'onboarding', (select count(*) from public.onboarding_items where is_done)::integer
    where public.hub_has_section('onboarding')
    union all
    select 'deals', (select count(*) from public.leads where stage = 'won')::integer
    where public.hub_has_section('pipeline')
    union all
    select 'documents', (select count(*) from public.documents where status = 'signed' and not is_template)::integer
    where public.hub_has_section('documents')
    union all
    select 'reports', (select count(*) from public.reports)::integer
    where public.hub_has_section('reports')
    union all
    select 'payments', (select count(*) from public.payments)::integer
    where public.hub_has_section('finance')
  ) as counts
  where public.hub_has_section('achievements')
$$;

revoke all on function public.hub_achievement_totals() from public, anon;
grant execute on function public.hub_achievement_totals() to authenticated;
