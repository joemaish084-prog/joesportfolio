import { addDays, differenceInCalendarDays, endOfMonth, format, getDaysInMonth, parseISO, startOfMonth, subDays, subMonths, differenceInCalendarMonths } from "date-fns";
import { toMinor } from "./money";
import { balances, inView, summarise, toBase, type Account, type FinCategory, type FinTx, type View } from "./finCentre";

// Deterministic maths for budgets and savings goals. Same rules as finCentre.ts:
// whole cents, KES, computed from the ledger, nothing estimated by a model.

export type Budget = { id: string; category_id: string; monthly_amount: number };

export const GOAL_KINDS = {
  emergency: "Emergency fund",
  savings: "Savings goal",
  investment: "Investment goal",
  purchase: "Planned purchase",
} as const;
export type GoalKind = keyof typeof GOAL_KINDS;
export type Goal = {
  id: string;
  name: string;
  kind: GoalKind;
  target_amount: number;
  account_id: string;
  target_date: string | null;
  archived_at: string | null;
};

const DAYS_PER_MONTH = 30.4375;
const iso = (d: Date) => format(d, "yyyy-MM-dd");

// ---------------------------------------------------------------- budgets

export type BudgetStatus = "ok" | "warn" | "over";
export type BudgetRow = {
  budgetId: string;
  categoryId: string;
  name: string;
  /** All in KES cents. */
  limit: number;
  spent: number;
  remaining: number;
  /** Month-end spend if the pace so far continues. Equals `spent` for a month that is over. */
  projected: number;
  /** spent / limit, can exceed 1. */
  pct: number;
  status: BudgetStatus;
};
export type BudgetProgress = {
  month: string;
  rows: BudgetRow[];
  /** Costs this month in categories that have no budget, including transfer fees. */
  unbudgeted: number;
  totalLimit: number;
  totalSpent: number;
};

/** A pace warning needs a few days of data: one early purchase says little about the month. */
const MIN_DAYS_FOR_PACE = 5;

/**
 * Spending against each budget for one month (default: the month containing `now`).
 * Only `expense` rows count against a category; transfer fees have no category so they
 * land in `unbudgeted`. Transfers and income never touch a budget.
 */
export function budgetProgress(
  accounts: Account[], categories: FinCategory[], txs: FinTx[], budgets: Budget[], view: View, now = new Date(), month?: string,
): BudgetProgress {
  const key = month ?? format(now, "yyyy-MM");
  const monthStart = parseISO(`${key}-01`);
  const from = iso(startOfMonth(monthStart)), to = iso(endOfMonth(monthStart));
  const names = new Map(categories.map(c => [c.id, c.name]));
  const budgeted = new Set(budgets.map(b => b.category_id));
  const byId = new Map(accounts.filter(a => inView(a.pocket, view)).map(a => [a.id, a]));

  const spent = new Map<string, number>();
  let unbudgeted = 0;
  for (const t of txs) {
    const a = byId.get(t.account_id);
    if (!a || t.occurred_on < from || t.occurred_on > to) continue;
    if (t.kind !== "expense" && t.kind !== "transfer_fee") continue;
    const cost = -toBase(toMinor(t.amount), a);
    if (t.kind === "expense" && t.category_id && budgeted.has(t.category_id)) spent.set(t.category_id, (spent.get(t.category_id) ?? 0) + cost);
    else unbudgeted += cost;
  }

  // Days into the month: the whole month once it is over, none yet if it is still ahead.
  const thisMonth = format(now, "yyyy-MM");
  const daysInMonth = getDaysInMonth(monthStart);
  const elapsed = key < thisMonth ? daysInMonth : key > thisMonth ? 0 : Math.min(daysInMonth, now.getDate());

  const rows: BudgetRow[] = budgets.map(b => {
    const limit = toMinor(b.monthly_amount);
    const s = spent.get(b.category_id) ?? 0;
    const paced = elapsed > 0 && elapsed < daysInMonth;
    const projected = paced ? Math.round((s * daysInMonth) / elapsed) : s;
    const status: BudgetStatus = s > limit ? "over" : paced && elapsed >= MIN_DAYS_FOR_PACE && projected > limit ? "warn" : "ok";
    return {
      budgetId: b.id, categoryId: b.category_id, name: names.get(b.category_id) ?? "Category",
      limit, spent: s, remaining: limit - s, projected, pct: limit ? s / limit : 0, status,
    };
  }).sort((a, b) => b.pct - a.pct);

  return {
    month: key, rows, unbudgeted,
    totalLimit: rows.reduce((n, r) => n + r.limit, 0),
    totalSpent: rows.reduce((n, r) => n + r.spent, 0),
  };
}

/** The up-to-three full months before this one that have history, or null with none. */
function historyWindow(accounts: Account[], txs: FinTx[], view: View, now: Date) {
  const ids = new Set(accounts.filter(a => inView(a.pocket, view)).map(a => a.id));
  let earliest: string | null = null;
  for (const t of txs) if (ids.has(t.account_id) && (!earliest || t.occurred_on < earliest)) earliest = t.occurred_on;
  if (!earliest) return null;
  const months = Math.min(3, Math.max(0, differenceInCalendarMonths(startOfMonth(now), parseISO(earliest))));
  if (months === 0) return null;
  return { months, range: { from: iso(startOfMonth(subMonths(now, months))), to: iso(endOfMonth(subMonths(now, 1))) } };
}

/**
 * Average monthly costs (expenses plus transfer fees, KES cents) over up to the three
 * full months before this one, using only months that have history. 0 with no history.
 */
export function averageMonthlySpend(accounts: Account[], txs: FinTx[], view: View, now = new Date()): number {
  const w = historyWindow(accounts, txs, view, now);
  if (!w) return 0;
  return Math.round(summarise(accounts, txs, view, w.range, w.range.to).expenses / w.months);
}

/** Average monthly spend per expense category (KES cents), same window as averageMonthlySpend. Feeds suggested budget amounts. */
export function categoryAverages(accounts: Account[], txs: FinTx[], view: View, now = new Date()): Map<string, number> {
  const out = new Map<string, number>();
  const w = historyWindow(accounts, txs, view, now);
  if (!w) return out;
  const byId = new Map(accounts.filter(a => inView(a.pocket, view)).map(a => [a.id, a]));
  for (const t of txs) {
    const a = byId.get(t.account_id);
    if (!a || t.kind !== "expense" || !t.category_id || t.occurred_on < w.range.from || t.occurred_on > w.range.to) continue;
    out.set(t.category_id, (out.get(t.category_id) ?? 0) - toBase(toMinor(t.amount), a));
  }
  for (const [k, v] of out) out.set(k, Math.round(v / w.months));
  return out;
}

// ---------------------------------------------------------------- goals

export type GoalStatus = "done" | "on_track" | "behind" | "no_data";
export type GoalProgress = {
  /** KES cents. */
  saved: number;
  target: number;
  remaining: number;
  /** 0 to 1. */
  pct: number;
  /** Average KES cents added per month over the last 90 days (or since the account opened). Null with under two weeks of history. */
  monthlyRate: number | null;
  /** Date the target is reached if that pace continues. Null when the pace is flat, negative or unknown. */
  etaDate: string | null;
  /** KES cents per month needed to hit the target date. Null without a target date. */
  requiredPerMonth: number | null;
  status: GoalStatus;
};

const WINDOW_DAYS = 90;
const MIN_HISTORY_DAYS = 14;

/** A goal's progress is its linked account's real balance, so transfers into the account are what advance it. */
export function goalProgress(goal: Goal, accounts: Account[], txs: FinTx[], now = new Date()): GoalProgress {
  const target = toMinor(goal.target_amount);
  const account = accounts.find(a => a.id === goal.account_id);
  const empty: GoalProgress = { saved: 0, target, remaining: target, pct: 0, monthlyRate: null, etaDate: null, requiredPerMonth: null, status: "no_data" };
  if (!account) return empty;

  const today = iso(now);
  const own = txs.filter(t => t.account_id === account.id);
  const saved = toBase(balances([account], own, today).get(account.id) ?? 0, account);
  if (saved >= target) return { ...empty, saved, remaining: 0, pct: 1, status: "done" };

  const remaining = target - saved;
  const pct = Math.max(0, saved / target);
  const dueMonths = goal.target_date ? Math.max(differenceInCalendarDays(parseISO(goal.target_date), now), 1) / DAYS_PER_MONTH : null;
  const requiredPerMonth = dueMonths === null ? null : Math.round(remaining / dueMonths);

  // Pace: balance change over the last 90 days, or since the account opened if that is newer.
  const windowStart = subDays(now, WINDOW_DAYS);
  const start = parseISO(account.opening_date) > windowStart ? parseISO(account.opening_date) : windowStart;
  const days = differenceInCalendarDays(now, start);
  if (days < MIN_HISTORY_DAYS) return { ...empty, saved, remaining, pct, requiredPerMonth };

  const before = toBase(balances([account], own, iso(start)).get(account.id) ?? 0, account);
  const monthlyRate = Math.round((saved - before) / (days / DAYS_PER_MONTH));
  const etaDate = monthlyRate > 0 ? iso(addDays(now, Math.ceil((remaining / monthlyRate) * DAYS_PER_MONTH))) : null;

  let status: GoalStatus;
  if (monthlyRate <= 0) status = "behind";
  else if (goal.target_date && etaDate && etaDate > goal.target_date) status = "behind";
  else status = "on_track";

  return { saved, target, remaining, pct, monthlyRate, etaDate, requiredPerMonth, status };
}
