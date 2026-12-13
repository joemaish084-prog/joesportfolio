-- Finance Centre, phase 1: accounts, categories, an append-only ledger,
-- internal transfers, reconciliation and an audit log.
--
-- Additive only: invoices, payments, expenses and business_funds are untouched.
-- Everything here is owner-only through one choke point, fin_has_access().
-- It is the hub admin today; a narrower "finance administrator" grant can be
-- added later by changing this one function.
--
-- Conventions
--   * Amounts are signed: money in is positive, money out is negative.
--   * An account's balance = opening_balance + sum(its transaction amounts).
--     Nothing stores a balance, so a balance can never drift from its history.
--   * Liabilities (credit cards, loans) carry a negative balance = amount owed.
--   * Transfers are two or three linked ledger legs, never income or expense.
--   * This records money movement. It never moves real money.

create or replace function public.fin_has_access()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_hub_admin()
$$;
revoke all on function public.fin_has_access() from public, anon;
grant execute on function public.fin_has_access() to authenticated;

-- ---------------------------------------------------------------- accounts
create table public.fin_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  kind text not null check (kind in ('bank','mpesa','cash','savings','money_market','sacco','investment','credit_card','loan')),
  pocket text not null check (pocket in ('business','personal','joint')),
  institution text check (institution is null or length(institution) <= 120),
  currency text not null default 'KES' check (currency ~ '^[A-Z]{3}$'),
  -- KES per 1 unit of this account's currency, entered by hand (no live FX feed).
  base_rate numeric(18,8) not null default 1,
  opening_balance numeric(14,2) not null default 0 check (abs(opening_balance) < 1000000000000),
  opening_date date not null default current_date,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((currency = 'KES' and base_rate = 1) or (currency <> 'KES' and base_rate > 0 and base_rate <> 1))
);

create trigger set_updated_at before update on public.fin_accounts
  for each row execute function public.hub_set_updated_at();

create function public.fin_account_guard() returns trigger language plpgsql as $$
begin
  if exists (select 1 from public.fin_transactions where account_id = new.id) then
    if new.currency <> old.currency then
      raise exception 'Currency cannot change once an account has transactions.';
    end if;
    if exists (select 1 from public.fin_transactions where account_id = new.id and occurred_on < new.opening_date) then
      raise exception 'Opening date is after existing transactions.';
    end if;
  end if;
  return new;
end $$;
create trigger fin_account_guard before update on public.fin_accounts
  for each row execute function public.fin_account_guard();

-- ---------------------------------------------------------------- categories
create table public.fin_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  kind text not null check (kind in ('income','expense')),
  pocket text not null default 'any' check (pocket in ('business','personal','any')),
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index fin_categories_name_kind on public.fin_categories (lower(btrim(name)), kind);

insert into public.fin_categories (name, kind, pocket) values
  ('Client payments', 'income', 'business'),
  ('Retainers', 'income', 'business'),
  ('Other business income', 'income', 'business'),
  ('Salary & drawings received', 'income', 'personal'),
  ('Interest & dividends', 'income', 'any'),
  ('Gifts & other income', 'income', 'personal'),
  ('Ad spend', 'expense', 'business'),
  ('Software & subscriptions', 'expense', 'any'),
  ('Contractors', 'expense', 'business'),
  ('Equipment', 'expense', 'any'),
  ('Marketing', 'expense', 'business'),
  ('Office & coworking', 'expense', 'business'),
  ('Taxes & levies', 'expense', 'any'),
  ('Bank & M-Pesa charges', 'expense', 'any'),
  ('Internet & airtime', 'expense', 'any'),
  ('Transport', 'expense', 'any'),
  ('Rent', 'expense', 'personal'),
  ('Food & eating out', 'expense', 'personal'),
  ('Groceries & household', 'expense', 'personal'),
  ('Bills & utilities', 'expense', 'personal'),
  ('Entertainment', 'expense', 'personal'),
  ('Health', 'expense', 'personal'),
  ('Education', 'expense', 'personal'),
  ('Shopping', 'expense', 'personal'),
  ('Other', 'expense', 'any');

-- ---------------------------------------------------------------- transfers
create table public.fin_transfers (
  id uuid primary key default gen_random_uuid(),
  occurred_on date not null,
  from_account_id uuid not null references public.fin_accounts(id) on delete restrict,
  to_account_id uuid not null references public.fin_accounts(id) on delete restrict,
  amount_out numeric(14,2) not null check (amount_out > 0 and amount_out < 1000000000000),
  amount_in numeric(14,2) not null check (amount_in > 0 and amount_in < 1000000000000),
  fee numeric(14,2) not null default 0 check (fee >= 0 and fee < 1000000000000),
  purpose text not null default 'transfer' check (purpose in ('transfer','owner_drawing','owner_contribution','savings','investment')),
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (from_account_id <> to_account_id)
);

-- ---------------------------------------------------------------- ledger
create table public.fin_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.fin_accounts(id) on delete restrict,
  occurred_on date not null,
  amount numeric(14,2) not null check (amount <> 0 and abs(amount) < 1000000000000),
  kind text not null check (kind in ('income','expense','transfer_out','transfer_in','transfer_fee','adjustment')),
  category_id uuid references public.fin_categories(id) on delete set null,
  description text not null check (length(btrim(description)) between 1 and 200),
  counterparty text check (counterparty is null or length(counterparty) <= 120),
  notes text,
  transfer_id uuid references public.fin_transfers(id) on delete cascade,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (kind = 'income' and amount > 0) or
    (kind in ('expense','transfer_out','transfer_fee') and amount < 0) or
    (kind = 'transfer_in' and amount > 0) or
    kind = 'adjustment'
  ),
  check ((kind in ('transfer_out','transfer_in','transfer_fee')) = (transfer_id is not null)),
  check (category_id is null or kind in ('income','expense'))
);
create index fin_transactions_account_date on public.fin_transactions (account_id, occurred_on desc);
create index fin_transactions_date on public.fin_transactions (occurred_on desc);
create index fin_transactions_transfer on public.fin_transactions (transfer_id) where transfer_id is not null;

create trigger set_updated_at before update on public.fin_transactions
  for each row execute function public.hub_set_updated_at();

create function public.fin_transaction_guard() returns trigger language plpgsql as $$
declare acc public.fin_accounts; cat_kind text;
begin
  select * into acc from public.fin_accounts where id = new.account_id;
  if tg_op = 'INSERT' and acc.archived_at is not null then
    raise exception 'Account is archived.';
  end if;
  if new.occurred_on < acc.opening_date then
    raise exception 'Date is before the account''s opening date.';
  end if;
  if new.category_id is not null then
    select kind into cat_kind from public.fin_categories where id = new.category_id;
    if cat_kind is distinct from new.kind then
      raise exception 'Category type does not match the transaction.';
    end if;
  end if;
  return new;
end $$;
create trigger fin_transaction_guard before insert or update on public.fin_transactions
  for each row execute function public.fin_transaction_guard();

-- ---------------------------------------------------------------- reconciliation
create table public.fin_reconciliations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.fin_accounts(id) on delete restrict,
  as_of date not null,
  statement_balance numeric(14,2) not null,
  book_balance numeric(14,2) not null,
  difference numeric(14,2) not null,
  adjustment_tx_id uuid references public.fin_transactions(id) on delete set null,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index fin_reconciliations_account on public.fin_reconciliations (account_id, as_of desc);

-- ---------------------------------------------------------------- audit log
create table public.fin_audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid default auth.uid(),
  table_name text not null,
  row_id uuid not null,
  action text not null check (action in ('insert','update','delete')),
  old_row jsonb,
  new_row jsonb
);
create index fin_audit_log_row on public.fin_audit_log (row_id, id);

create function public.fin_audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.fin_audit_log (table_name, row_id, action, old_row, new_row)
  values (
    tg_table_name,
    coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id')::uuid,
    lower(tg_op),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end $$;
revoke all on function public.fin_audit() from public, anon, authenticated;

create trigger fin_audit after insert or update or delete on public.fin_accounts for each row execute function public.fin_audit();
create trigger fin_audit after insert or update or delete on public.fin_categories for each row execute function public.fin_audit();
create trigger fin_audit after insert or update or delete on public.fin_transfers for each row execute function public.fin_audit();
create trigger fin_audit after insert or update or delete on public.fin_transactions for each row execute function public.fin_audit();
create trigger fin_audit after insert or update or delete on public.fin_reconciliations for each row execute function public.fin_audit();

-- ---------------------------------------------------------------- balances
create view public.fin_account_balances with (security_invoker = true) as
select
  a.id as account_id,
  a.opening_balance + coalesce(sum(t.amount), 0) as balance,
  count(t.id)::int as tx_count,
  max(t.occurred_on) as last_activity
from public.fin_accounts a
left join public.fin_transactions t on t.account_id = a.id
group by a.id;

-- ---------------------------------------------------------------- functions
create function public.fin_create_transfer(
  p_from uuid, p_to uuid, p_amount_out numeric, p_amount_in numeric,
  p_fee numeric, p_date date, p_purpose text, p_note text
) returns uuid language plpgsql security definer set search_path = public as $$
declare src public.fin_accounts; dst public.fin_accounts; v_in numeric; v_fee numeric := coalesce(p_fee, 0); v_id uuid;
begin
  if not public.fin_has_access() then raise exception 'Finance access required.'; end if;
  if p_from is not distinct from p_to then raise exception 'Choose two different accounts.'; end if;
  select * into src from public.fin_accounts where id = p_from;
  select * into dst from public.fin_accounts where id = p_to;
  if src.id is null or dst.id is null then raise exception 'Account not found.'; end if;
  if src.archived_at is not null or dst.archived_at is not null then raise exception 'Account is archived.'; end if;
  if p_amount_out is null or p_amount_out <= 0 or p_amount_out <> round(p_amount_out, 2) then
    raise exception 'Enter a positive amount with at most two decimal places.';
  end if;
  if v_fee < 0 or v_fee <> round(v_fee, 2) then raise exception 'Enter a fee of zero or more, with at most two decimal places.'; end if;
  if src.currency = dst.currency then
    v_in := coalesce(p_amount_in, p_amount_out);
    if v_in <> p_amount_out then
      raise exception 'Both accounts use the same currency, so the amount received must equal the amount sent.';
    end if;
  else
    if p_amount_in is null or p_amount_in <= 0 or p_amount_in <> round(p_amount_in, 2) then
      raise exception 'Enter the received amount for a transfer between currencies.';
    end if;
    v_in := p_amount_in;
  end if;
  if p_purpose = 'owner_drawing' and not (src.pocket = 'business' and dst.pocket = 'personal') then
    raise exception 'An owner drawing must go from a business account to a personal account.';
  end if;
  if p_purpose = 'owner_contribution' and not (src.pocket = 'personal' and dst.pocket = 'business') then
    raise exception 'An owner contribution must go from a personal account to a business account.';
  end if;

  insert into public.fin_transfers (occurred_on, from_account_id, to_account_id, amount_out, amount_in, fee, purpose, note)
  values (p_date, p_from, p_to, p_amount_out, v_in, v_fee, coalesce(p_purpose, 'transfer'), nullif(btrim(coalesce(p_note, '')), ''))
  returning id into v_id;

  insert into public.fin_transactions (account_id, occurred_on, amount, kind, description, transfer_id)
  values (p_from, p_date, -p_amount_out, 'transfer_out', 'Transfer to ' || dst.name, v_id),
         (p_to, p_date, v_in, 'transfer_in', 'Transfer from ' || src.name, v_id);
  if v_fee > 0 then
    insert into public.fin_transactions (account_id, occurred_on, amount, kind, description, transfer_id)
    values (p_from, p_date, -v_fee, 'transfer_fee', 'Transfer fee', v_id);
  end if;
  return v_id;
end $$;

create function public.fin_delete_transfer(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.fin_has_access() then raise exception 'Finance access required.'; end if;
  delete from public.fin_transfers where id = p_id;
  if not found then raise exception 'Transfer not found.'; end if;
end $$;

create function public.fin_reconcile(
  p_account uuid, p_as_of date, p_statement_balance numeric, p_post_adjustment boolean, p_note text
) returns public.fin_reconciliations language plpgsql security definer set search_path = public as $$
declare acc public.fin_accounts; v_book numeric; v_diff numeric; v_tx uuid; result public.fin_reconciliations;
begin
  if not public.fin_has_access() then raise exception 'Finance access required.'; end if;
  select * into acc from public.fin_accounts where id = p_account for update;
  if acc.id is null then raise exception 'Account not found.'; end if;
  if p_as_of is null or p_as_of < acc.opening_date then raise exception 'Date is before the account''s opening date.'; end if;
  if p_statement_balance is null or p_statement_balance <> round(p_statement_balance, 2) or abs(p_statement_balance) >= 1000000000000 then
    raise exception 'Enter the statement balance with at most two decimal places.';
  end if;
  select acc.opening_balance + coalesce(sum(amount), 0) into v_book
    from public.fin_transactions where account_id = p_account and occurred_on <= p_as_of;
  v_diff := round(p_statement_balance - v_book, 2);
  if p_post_adjustment and v_diff <> 0 then
    insert into public.fin_transactions (account_id, occurred_on, amount, kind, description)
    values (p_account, p_as_of, v_diff, 'adjustment',
            left('Reconciliation adjustment' || coalesce(' - ' || nullif(btrim(p_note), ''), ''), 200))
    returning id into v_tx;
  end if;
  insert into public.fin_reconciliations (account_id, as_of, statement_balance, book_balance, difference, adjustment_tx_id, note)
  values (p_account, p_as_of, p_statement_balance, v_book, v_diff, v_tx, nullif(btrim(coalesce(p_note, '')), ''))
  returning * into result;
  return result;
end $$;

-- ---------------------------------------------------------------- access
alter table public.fin_accounts enable row level security;
alter table public.fin_categories enable row level security;
alter table public.fin_transfers enable row level security;
alter table public.fin_transactions enable row level security;
alter table public.fin_reconciliations enable row level security;
alter table public.fin_audit_log enable row level security;

revoke all on table public.fin_accounts, public.fin_categories, public.fin_transfers, public.fin_transactions,
  public.fin_reconciliations, public.fin_audit_log, public.fin_account_balances from public, anon;
grant select, insert, update, delete on public.fin_accounts, public.fin_categories to authenticated;
grant select, insert, update, delete on public.fin_transactions to authenticated;
grant select on public.fin_transfers, public.fin_reconciliations, public.fin_audit_log, public.fin_account_balances to authenticated;

create policy "Finance access" on public.fin_accounts for all to authenticated
  using (public.fin_has_access()) with check (public.fin_has_access());
create policy "Finance access" on public.fin_categories for all to authenticated
  using (public.fin_has_access()) with check (public.fin_has_access());
-- Transfer legs and reconciliation adjustments are written only by the functions
-- above and can't be edited or removed one by one.
create policy "Finance access" on public.fin_transactions for all to authenticated
  using (public.fin_has_access() and transfer_id is null and kind in ('income','expense'))
  with check (public.fin_has_access() and transfer_id is null and kind in ('income','expense'));
create policy "Finance read" on public.fin_transactions for select to authenticated
  using (public.fin_has_access());
create policy "Finance read" on public.fin_transfers for select to authenticated using (public.fin_has_access());
create policy "Finance read" on public.fin_reconciliations for select to authenticated using (public.fin_has_access());
create policy "Finance read" on public.fin_audit_log for select to authenticated using (public.fin_has_access());

revoke all on function public.fin_create_transfer(uuid, uuid, numeric, numeric, numeric, date, text, text) from public, anon;
revoke all on function public.fin_delete_transfer(uuid) from public, anon;
revoke all on function public.fin_reconcile(uuid, date, numeric, boolean, text) from public, anon;
grant execute on function public.fin_create_transfer(uuid, uuid, numeric, numeric, numeric, date, text, text) to authenticated;
grant execute on function public.fin_delete_transfer(uuid) to authenticated;
grant execute on function public.fin_reconcile(uuid, date, numeric, boolean, text) to authenticated;
