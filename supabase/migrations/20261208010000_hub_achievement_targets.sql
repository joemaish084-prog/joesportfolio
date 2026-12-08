-- Record the transition date for statuses that previously had no reliable date.
alter table public.leads add column won_at timestamptz;
alter table public.documents add column signed_at timestamptz;

create function public.hub_stamp_lead_win() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.stage <> 'won' then
    new.won_at := null;
  elsif tg_op = 'INSERT' or old.stage <> 'won' then
    new.won_at := now();
  else
    new.won_at := old.won_at;
  end if;
  return new;
end $$;
create trigger stamp_lead_win before insert or update on public.leads
  for each row execute function public.hub_stamp_lead_win();

create function public.hub_stamp_document_signature() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status <> 'signed' then
    new.signed_at := null;
  elsif tg_op = 'INSERT' or old.status <> 'signed' then
    new.signed_at := now();
  else
    new.signed_at := old.signed_at;
  end if;
  return new;
end $$;
create trigger stamp_document_signature before insert or update on public.documents
  for each row execute function public.hub_stamp_document_signature();

revoke all on function public.hub_stamp_lead_win(), public.hub_stamp_document_signature() from public, anon;

create table public.hub_achievement_targets (
  month_start date not null check (month_start between date '0001-01-01' and date '9999-12-01' and extract(day from month_start) = 1),
  metric text not null check (metric in ('tasks', 'onboarding', 'pipeline', 'documents', 'reports', 'finance', 'achievements')),
  target integer not null check (target between 1 and 1000000),
  primary key (month_start, metric)
);

alter table public.hub_achievement_targets enable row level security;
revoke all on public.hub_achievement_targets from public, anon, authenticated;
grant select, insert, delete on public.hub_achievement_targets to authenticated;
grant update (target) on public.hub_achievement_targets to authenticated;
create policy "Editors access targets in their sections" on public.hub_achievement_targets for all to authenticated
  using (public.hub_can_work() and public.hub_has_section('achievements') and public.hub_has_section(metric))
  with check (public.hub_can_work() and public.hub_has_section('achievements') and public.hub_has_section(metric));

create function public.hub_set_achievement_target(_month date, _metric text, _target integer)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if _target is null then
    delete from public.hub_achievement_targets where month_start = _month and metric = _metric;
    if not found then raise exception 'This target is no longer available'; end if;
  else
    insert into public.hub_achievement_targets (month_start, metric, target) values (_month, _metric, _target)
    on conflict (month_start, metric) do update set target = excluded.target;
  end if;
end $$;

-- Count dated activity within a calendar month in the Hub's business timezone.
-- Security invoker keeps the existing row-level policies on each source in effect.
create function public.hub_monthly_achievement_progress(_month date)
returns table(metric text, total integer, target integer)
language sql stable security invoker set search_path = '' as $$
  with bounds as (
    select _month as first_day,
      (_month + interval '1 month')::date as next_month,
      _month::timestamp at time zone 'Africa/Nairobi' as start_at,
      (_month + interval '1 month') at time zone 'Africa/Nairobi' as end_at,
      (now() at time zone 'Africa/Nairobi')::date as today
    where _month between date '0001-01-01' and date '9999-12-01' and extract(day from _month) = 1
      and public.hub_can_work() and public.hub_has_section('achievements')
  )
  select totals.metric, totals.total::integer, goals.target
  from bounds b
  cross join lateral (
    select 'tasks' as metric, (select count(*) from public.tasks where status = 'done' and completed_at >= b.start_at and completed_at < b.end_at) as total
    where public.hub_has_section('tasks')
    union all
    select 'onboarding', (select count(*) from public.onboarding_items where is_done and done_at >= b.start_at and done_at < b.end_at)
    where public.hub_has_section('onboarding')
    union all
    select 'pipeline', (select count(*) from public.leads where stage = 'won' and won_at >= b.start_at and won_at < b.end_at)
    where public.hub_has_section('pipeline')
    union all
    select 'documents', (select count(*) from public.documents where status = 'signed' and not is_template and signed_at >= b.start_at and signed_at < b.end_at)
    where public.hub_has_section('documents')
    union all
    select 'reports', (select count(*) from public.reports where created_at >= b.start_at and created_at < b.end_at)
    where public.hub_has_section('reports')
    union all
    select 'finance', (select count(*) from public.payments where paid_on >= b.first_day and paid_on < b.next_month and paid_on <= b.today)
    where public.hub_has_section('finance')
    union all
    select 'achievements', (select count(*) from public.hub_wins where achieved_on >= b.first_day and achieved_on < b.next_month and achieved_on <= b.today)
  ) as totals
  left join public.hub_achievement_targets goals on goals.month_start = b.first_day and goals.metric = totals.metric
$$;

revoke all on function public.hub_set_achievement_target(date,text,integer), public.hub_monthly_achievement_progress(date) from public, anon;
grant execute on function public.hub_set_achievement_target(date,text,integer), public.hub_monthly_achievement_progress(date) to authenticated;
