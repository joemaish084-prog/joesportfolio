-- Removes Finance Centre budgets and goals. Destroys every budget and goal:
-- export first. Accounts, the ledger and the audit log are not touched
-- (audit rows already written for these tables stay in fin_audit_log).
drop table if exists public.fin_goals;
drop table if exists public.fin_budgets;
drop function if exists public.fin_goal_guard();
drop function if exists public.fin_budget_guard();
