-- Web Push data is private to the functions. Signed-in settings requests use
-- the caller's JWT for membership checks before writing through service_role.
create table public.hub_push_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  categories text[] not null default '{}' check (
    categories <@ array['task_due','task_overdue','task_assigned','meeting','invoice_due','invoice_outstanding','briefing']::text[]
      and array_position(categories, null) is null
  )
);

create table public.hub_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 2048),
  p256dh text not null check (length(p256dh) = 87),
  auth_key text not null check (length(auth_key) = 22),
  vapid_key text not null check (length(vapid_key) = 87),
  created_at timestamptz not null default now()
);
create index hub_push_subscriptions_user_idx on public.hub_push_subscriptions(user_id);

create table public.hub_push_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index hub_push_assignments_recent_idx on public.hub_push_assignments(created_at, user_id);

create table public.hub_push_deliveries (
  subscription_id uuid not null references public.hub_push_subscriptions(id) on delete cascade,
  event_key text not null check (length(event_key) <= 200),
  attempted_at timestamptz not null default now(),
  primary key (subscription_id, event_key)
);
create index hub_push_deliveries_attempted_idx on public.hub_push_deliveries(attempted_at);

alter table public.hub_push_preferences enable row level security;
alter table public.hub_push_subscriptions enable row level security;
alter table public.hub_push_assignments enable row level security;
alter table public.hub_push_deliveries enable row level security;
revoke all on public.hub_push_preferences, public.hub_push_subscriptions, public.hub_push_assignments,
  public.hub_push_deliveries from public, anon, authenticated;
grant all on public.hub_push_preferences, public.hub_push_subscriptions, public.hub_push_assignments,
  public.hub_push_deliveries to service_role;

create function public.hub_push_set_preference(p_user_id uuid, p_category text, p_enabled boolean) returns void
language sql set search_path = '' as $$
  insert into public.hub_push_preferences (user_id, categories)
  values (p_user_id, case when p_enabled then array[p_category] else '{}' end)
  on conflict (user_id) do update set categories = case
    when not p_enabled then array_remove(hub_push_preferences.categories, p_category)
    when p_category = any(hub_push_preferences.categories) then hub_push_preferences.categories
    else array_append(hub_push_preferences.categories, p_category)
  end;
$$;
revoke all on function public.hub_push_set_preference(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.hub_push_set_preference(uuid,text,boolean) to service_role;

create function public.hub_push_record_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is not null and (tg_op = 'INSERT' or old.assigned_to is distinct from new.assigned_to) then
    insert into public.hub_push_assignments(task_id, user_id, created_at) values (new.id, new.assigned_to, clock_timestamp());
  end if;
  return new;
end;
$$;
revoke all on function public.hub_push_record_assignment() from public, anon, authenticated;
create trigger hub_push_task_assignment after insert or update of assigned_to on public.tasks
  for each row execute function public.hub_push_record_assignment();

create function public.hub_push_is_admin(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_role(p_user_id, 'admin'::public.app_role);
$$;
revoke all on function public.hub_push_is_admin(uuid) from public, anon, authenticated;
grant execute on function public.hub_push_is_admin(uuid) to service_role;

-- Match the Hub's active membership, task, calendar and admin-only finance
-- boundaries for a background job that has no end-user JWT.
create view public.hub_push_targets with (security_invoker = true) as
select s.id as subscription_id, s.user_id, s.vapid_key,
  p.categories,
  access.admin or m.role = 'contributor' or (m.role = 'editor' and (m.sections is null or 'tasks' = any(m.sections))) as tasks,
  access.admin or (m.role = 'editor' and (m.sections is null or 'calendar' = any(m.sections))) as calendar,
  access.admin as finance
from public.hub_push_subscriptions s
join public.hub_push_preferences p on p.user_id = s.user_id
left join public.hub_team_members m on m.user_id = s.user_id and m.active
cross join lateral (select public.hub_push_is_admin(s.user_id)) as access(admin)
where access.admin or m.user_id is not null;
revoke all on public.hub_push_targets from public, anon, authenticated;
grant select on public.hub_push_targets to service_role;

create function public.hub_push_candidates(p_now timestamptz, p_vapid_key text, p_limit integer default 100,
  p_subscription_id uuid default null, p_event_key text default null)
returns table(subscription_id uuid, user_id uuid, category text, event_key text)
language sql stable set search_path = '' as $$
  with clock as (
    select (p_now at time zone 'Africa/Nairobi')::date as day,
      (p_now at time zone 'Africa/Nairobi')::time as time_of_day
  ), targets as (
    select * from public.hub_push_targets where vapid_key = p_vapid_key
      and (p_subscription_id is null or subscription_id = p_subscription_id)
  ), events as (
    select d.subscription_id, d.user_id, 'task_assigned' as category, 'assigned:' || a.id as event_key, 0 as priority
    from targets d
    join public.hub_push_assignments a on a.user_id = d.user_id
    join public.tasks t on t.id = a.task_id and t.assigned_to = d.user_id
    where d.tasks and 'task_assigned' = any(d.categories) and a.created_at between p_now - interval '1 day' and p_now
      and t.archived_at is null and t.status <> 'done'
      and not exists (select 1 from public.hub_push_assignments newer where newer.task_id = a.task_id and newer.created_at > a.created_at)
    union all
    select d.subscription_id, d.user_id, k.category, k.category || ':' || t.id || ':' || t.due_date, 1
    from targets d cross join clock c
    join public.tasks t on t.archived_at is null and t.status <> 'done' and t.due_date is not null
    cross join lateral (select case when t.due_date < c.day then 'task_overdue' else 'task_due' end as category) k
    where d.tasks and k.category = any(d.categories) and (t.assigned_to = d.user_id or (d.finance and t.assigned_to is null))
      and t.due_date between c.day - 30 and c.day + 1
    union all
    select d.subscription_id, d.user_id, k.category, k.category || ':' || i.id || ':' || i.due_date, 1
    from targets d cross join clock c
    join public.invoices i on i.status = 'sent' and i.due_date between c.day - 30 and c.day + 3
    cross join lateral (select case when i.due_date < c.day then 'invoice_outstanding' else 'invoice_due' end as category) k
    where d.finance and k.category = any(d.categories)
      and i.amount > coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id), 0)
    union all
    select d.subscription_id, d.user_id, 'briefing', 'briefing:' || c.day, 2
    from targets d cross join clock c
    where 'briefing' = any(d.categories) and c.time_of_day between time '08:00' and time '10:00'
  )
  select e.subscription_id, e.user_id, e.category, e.event_key from events e
  where (p_event_key is null or e.event_key = p_event_key) and not exists (
    select 1 from public.hub_push_deliveries sent where sent.subscription_id = e.subscription_id and sent.event_key = e.event_key
  )
  order by e.priority, e.event_key, e.subscription_id
  limit greatest(0, least(p_limit, 100));
$$;
revoke all on function public.hub_push_candidates(timestamptz,text,integer,uuid,text) from public, anon, authenticated;
grant execute on function public.hub_push_candidates(timestamptz,text,integer,uuid,text) to service_role;

-- Claim only a currently eligible alert. A task reassignment, invoice payment,
-- preference change, or revoked section can invalidate a prepared candidate.
create function public.hub_push_claim(p_subscription_id uuid, p_user_id uuid, p_event_key text, p_category text, p_vapid_key text)
returns boolean language sql set search_path = '' as $$
  with claimed as (
    insert into public.hub_push_deliveries(subscription_id, event_key)
    select p_subscription_id, p_event_key
    where case when p_category = 'meeting' then exists (
      select 1 from public.hub_push_targets t join public.google_calendar_connections g on g.user_id = t.user_id
      where t.subscription_id = p_subscription_id and t.user_id = p_user_id and t.vapid_key = p_vapid_key
        and t.calendar and 'meeting' = any(t.categories)
    ) else exists (
      select 1 from public.hub_push_candidates(now(), p_vapid_key, 1, p_subscription_id, p_event_key) c
      where c.user_id = p_user_id and c.category = p_category
    ) end
    on conflict (subscription_id, event_key) do nothing returning 1
  )
  select exists(select 1 from claimed);
$$;
revoke all on function public.hub_push_claim(uuid,uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.hub_push_claim(uuid,uuid,text,text,text) to service_role;
