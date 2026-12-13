-- Finance Centre: monthly budgets and savings goals.
--
-- Builds on 20261213000000_finance_centre_phase1.sql. Additive only.
-- Same owner-only choke point (fin_has_access) and the same append-only audit
-- trail as the rest of the Finance Centre.
--
--   * A budget is a monthly limit in KES for one expense category. What was
--     spent is never stored: it is computed from the ledger, so a budget cannot
--     drift from the transactions behind it.
--   * A goal is a target in KES tied to one account (an emergency-fund pot, a
--     savings account, an investment account). Progress is that account's real
--     balance, so moving money there with a transfer is what advances the goal.

-- ---------------------------------------------------------------- budgets
create table public.fin_budgets (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null unique references public.fin_categories (id) on delete cascade,
  monthly_amount numeric(14,2) not null check (monthly_amount > 0 and monthly_amount < 1000000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.fin_budgets
  for each row execute function public.hub_set_updated_at();

create function public.fin_budget_guard() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.fin_categories where id = new.category_id and kind = 'expense') then
    raise exception 'A budget needs an expense category.';
  end if;
  return new;
end $$;
create trigger fin_budget_guard before insert or update on public.fin_budgets
  for each row execute function public.fin_budget_guard();

-- ---------------------------------------------------------------- goals
create table public.fin_goals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  kind text not null default 'savings' check (kind in ('emergency','savings','investment','purchase')),
  target_amount numeric(14,2) not null check (target_amount > 0 and target_amount < 1000000000000),
  -- restrict: an account that backs a goal is archived, not deleted, so the goal keeps its source.
  account_id uuid not null references public.fin_accounts (id) on delete restrict,
  target_date date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index fin_goals_account on public.fin_goals (account_id);

create trigger set_updated_at before update on public.fin_goals
  for each row execute function public.hub_set_updated_at();

create function public.fin_goal_guard() returns trigger language plpgsql as $$
begin
  if (tg_op = 'INSERT' or new.account_id is distinct from old.account_id) and exists (
    select 1 from public.fin_accounts where id = new.account_id and (archived_at is not null or kind in ('credit_card','loan'))
  ) then
    raise exception 'A goal needs an active asset account, not a liability or an archived account.';
  end if;
  return new;
end $$;
create trigger fin_goal_guard before insert or update on public.fin_goals
  for each row execute function public.fin_goal_guard();

-- ---------------------------------------------------------------- audit
create trigger fin_audit after insert or update or delete on public.fin_budgets for each row execute function public.fin_audit();
create trigger fin_audit after insert or update or delete on public.fin_goals for each row execute function public.fin_audit();

-- ---------------------------------------------------------------- access
alter table public.fin_budgets enable row level security;
alter table public.fin_goals enable row level security;

revoke all on table public.fin_budgets, public.fin_goals from public, anon;
grant select, insert, update, delete on public.fin_budgets, public.fin_goals to authenticated;

create policy "Finance access" on public.fin_budgets for all to authenticated
  using (public.fin_has_access()) with check (public.fin_has_access());
create policy "Finance access" on public.fin_goals for all to authenticated
  using (public.fin_has_access()) with check (public.fin_has_access());
