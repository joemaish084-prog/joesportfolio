-- Removes the Finance Centre phase 1 objects. Destroys every account, ledger
-- row, transfer, reconciliation and audit record in them: export first.
-- invoices, payments, expenses and business_funds are not touched.
drop function if exists public.fin_reconcile(uuid, date, numeric, boolean, text);
drop function if exists public.fin_delete_transfer(uuid);
drop function if exists public.fin_create_transfer(uuid, uuid, numeric, numeric, numeric, date, text, text);
drop view if exists public.fin_account_balances;
drop table if exists public.fin_audit_log;
drop table if exists public.fin_reconciliations;
drop table if exists public.fin_transactions;
drop table if exists public.fin_transfers;
drop table if exists public.fin_categories;
drop table if exists public.fin_accounts;
drop function if exists public.fin_transaction_guard();
drop function if exists public.fin_account_guard();
drop function if exists public.fin_audit();
drop function if exists public.fin_has_access();
