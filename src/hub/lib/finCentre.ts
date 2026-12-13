import { addDays, differenceInCalendarDays, endOfMonth, format, parseISO, startOfMonth, startOfYear, subDays, subMonths } from "date-fns";
import { fromMinor, toMinor } from "./money";

// Deterministic maths behind the Finance Centre. Everything the dashboard shows
// is computed here from accounts and ledger rows, in whole cents, so the figures
// always agree with each other and are covered by tests. No AI, no estimates.

export const ACCOUNT_KINDS = {
  bank: { label: "Bank account", liability: false, liquid: true },
  mpesa: { label: "M-Pesa", liability: false, liquid: true },
  cash: { label: "Cash wallet", liability: false, liquid: true },
  savings: { label: "Savings account", liability: false, liquid: true },
  money_market: { label: "Money market fund", liability: false, liquid: true },
  sacco: { label: "SACCO", liability: false, liquid: false },
  investment: { label: "Investment account", liability: false, liquid: false },
  credit_card: { label: "Credit card", liability: true, liquid: false },
  loan: { label: "Loan", liability: true, liquid: false },
} as const;
export type AccountKind = keyof typeof ACCOUNT_KINDS;
export const ACCOUNT_KIND_IDS = Object.keys(ACCOUNT_KINDS) as AccountKind[];
export const POCKETS = { business: "Business", personal: "Personal", joint: "Joint" } as const;
export type Pocket = keyof typeof POCKETS;

export type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  pocket: Pocket;
  institution: string | null;
  currency: string;
  /** KES per 1 unit of this account's currency, entered by hand. */
  base_rate: number;
  opening_balance: number;
  opening_date: string;
  notes: string | null;
  archived_at: string | null;
};
export type FinCategory = {
  id: string;
  name: string;
  kind: "income" | "expense";
  pocket: "business" | "personal" | "any";
  archived_at: string | null;
};
export type TxKind = "income" | "expense" | "transfer_out" | "transfer_in" | "transfer_fee" | "adjustment";
export type FinTx = {
  id: string;
  account_id: string;
  occurred_on: string;
  amount: number;
  kind: TxKind;
  category_id: string | null;
  description: string;
  counterparty: string | null;
  notes: string | null;
  transfer_id: string | null;
};
export const TRANSFER_PURPOSES = {
  transfer: "Transfer",
  owner_drawing: "Owner drawing",
  owner_contribution: "Owner contribution",
  savings: "Savings",
  investment: "Investment",
} as const;
export type TransferPurpose = keyof typeof TRANSFER_PURPOSES;
export type FinTransfer = {
  id: string;
  occurred_on: string;
  from_account_id: string;
  to_account_id: string;
  amount_out: number;
  amount_in: number;
  fee: number;
  purpose: TransferPurpose;
  note: string | null;
};

// ---------------------------------------------------------------- views and ranges

export type View = "all" | "business" | "personal";
export const VIEW_LABEL: Record<View, string> = { all: "Everything", business: "Business", personal: "Personal" };
/** Joint accounts count as personal money. */
export const inView = (pocket: Pocket, view: View) =>
  view === "all" || (view === "business" ? pocket === "business" : pocket !== "business");

export type DateRange = { from: string; to: string };
export type Preset = "this_month" | "last_month" | "30d" | "90d" | "this_year" | "all";
export const PRESET_LABEL: Record<Preset, string> = {
  this_month: "This month",
  last_month: "Last month",
  "30d": "30 days",
  "90d": "90 days",
  this_year: "This year",
  all: "All time",
};
const iso = (d: Date) => format(d, "yyyy-MM-dd");

export function presetRange(preset: Preset, now = new Date(), earliest?: string): DateRange {
  switch (preset) {
    case "this_month": return { from: iso(startOfMonth(now)), to: iso(endOfMonth(now)) };
    case "last_month": {
      const last = subMonths(now, 1);
      return { from: iso(startOfMonth(last)), to: iso(endOfMonth(last)) };
    }
    case "30d": return { from: iso(subDays(now, 30)), to: iso(now) };
    case "90d": return { from: iso(subDays(now, 90)), to: iso(now) };
    case "this_year": return { from: iso(startOfYear(now)), to: iso(now) };
    case "all": return { from: earliest ?? iso(startOfYear(now)), to: iso(now) };
  }
}

const inRange = (date: string, range: DateRange) => date >= range.from && date <= range.to;

// ---------------------------------------------------------------- balances

/** Native-currency balance per account in cents: opening balance (from its opening date) plus every transaction up to asOf. */
export function balances(accounts: Account[], txs: FinTx[], asOf?: string) {
  const map = new Map<string, number>();
  for (const a of accounts) map.set(a.id, asOf && asOf < a.opening_date ? 0 : toMinor(a.opening_balance));
  for (const t of txs) {
    if (asOf && t.occurred_on > asOf) continue;
    const current = map.get(t.account_id);
    if (current !== undefined) map.set(t.account_id, current + toMinor(t.amount));
  }
  return map;
}

/** Cents in the account's currency → cents in KES at the account's manual rate. */
export const toBase = (minor: number, account: Pick<Account, "base_rate">) => Math.round(minor * Number(account.base_rate));

export const todayIso = () => iso(new Date());

export type Summary = {
  available: number;
  invested: number;
  liabilities: number;
  netPosition: number;
  income: number;
  expenses: number;
  adjustments: number;
  net: number;
  savingsRate: number | null;
};

/** Everything in KES cents. Balances are as of `asOf`; flows are inside `range`. */
export function summarise(accounts: Account[], txs: FinTx[], view: View, range: DateRange, asOf = todayIso()): Summary {
  const scoped = accounts.filter(a => inView(a.pocket, view));
  const live = scoped.filter(a => !a.archived_at);
  const bal = balances(live, txs, asOf);
  let available = 0, invested = 0, liabilities = 0;
  for (const a of live) {
    const base = toBase(bal.get(a.id) ?? 0, a);
    const kind = ACCOUNT_KINDS[a.kind];
    if (kind.liability) liabilities -= base;
    else if (kind.liquid) available += base;
    else invested += base;
  }

  const byId = new Map(scoped.map(a => [a.id, a]));
  let income = 0, expenses = 0, adjustments = 0;
  for (const t of txs) {
    const a = byId.get(t.account_id);
    if (!a || !inRange(t.occurred_on, range)) continue;
    const base = toBase(toMinor(t.amount), a);
    if (t.kind === "income") income += base;
    else if (t.kind === "expense" || t.kind === "transfer_fee") expenses += -base;
    else if (t.kind === "adjustment") adjustments += base;
    // transfer_out / transfer_in move money between accounts: never income or expense.
  }
  return {
    available, invested, liabilities,
    netPosition: available + invested - liabilities,
    income, expenses, adjustments,
    net: income - expenses,
    savingsRate: income > 0 ? (income - expenses) / income : null,
  };
}

// ---------------------------------------------------------------- series

export type MonthPoint = { key: string; month: string; income: number; expenses: number; net: number };

/** Flow rows (income and costs only) in view and range, in KES cents. */
function flows(accounts: Account[], txs: FinTx[], view: View, range: DateRange) {
  const byId = new Map(accounts.filter(a => inView(a.pocket, view)).map(a => [a.id, a]));
  const rows: { tx: FinTx; base: number }[] = [];
  for (const tx of txs) {
    const a = byId.get(tx.account_id);
    if (!a || !inRange(tx.occurred_on, range)) continue;
    if (tx.kind === "income" || tx.kind === "expense" || tx.kind === "transfer_fee") rows.push({ tx, base: toBase(toMinor(tx.amount), a) });
  }
  return rows;
}

export function monthlySeries(accounts: Account[], txs: FinTx[], view: View, range: DateRange): MonthPoint[] {
  const out = new Map<string, MonthPoint>();
  for (let m = startOfMonth(parseISO(range.from)); m <= parseISO(range.to); m = addDays(endOfMonth(m), 1)) {
    const key = format(m, "yyyy-MM");
    out.set(key, { key, month: format(m, "MMM yy"), income: 0, expenses: 0, net: 0 });
  }
  for (const { tx, base } of flows(accounts, txs, view, range)) {
    const p = out.get(tx.occurred_on.slice(0, 7));
    if (!p) continue;
    if (tx.kind === "income") p.income += base; else p.expenses += -base;
  }
  return [...out.values()].map(p => ({ ...p, income: fromMinor(p.income), expenses: fromMinor(p.expenses), net: fromMinor(p.income - p.expenses) }));
}

export type Slice = { key: string; name: string; value: number; share: number };

/** Expenses by category in KES, largest first, with the tail folded into "Everything else". */
export function categoryBreakdown(
  accounts: Account[], categories: FinCategory[], txs: FinTx[], view: View, range: DateRange, top = 6,
): Slice[] {
  const names = new Map(categories.map(c => [c.id, c.name]));
  const totals = new Map<string, { name: string; value: number }>();
  for (const { tx, base } of flows(accounts, txs, view, range)) {
    if (tx.kind === "income") continue;
    const key = tx.kind === "transfer_fee" ? "fees" : tx.category_id ?? "none";
    const name = tx.kind === "transfer_fee" ? "Transfer fees" : tx.category_id ? names.get(tx.category_id) ?? "Other" : "Uncategorised";
    const row = totals.get(key) ?? { name, value: 0 };
    row.value += -base;
    totals.set(key, row);
  }
  const sorted = [...totals.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.value - a.value);
  const total = sorted.reduce((s, r) => s + r.value, 0);
  const head = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((s, r) => s + r.value, 0);
  const rows = rest > 0 ? [...head, { key: "rest", name: "Everything else", value: rest }] : head;
  return rows.map(r => ({ key: r.key, name: r.name, value: fromMinor(r.value), share: total ? r.value / total : 0 }));
}

/** date → KES spent that day (major units). Feeds the spending heatmap. */
export function dailySpend(accounts: Account[], txs: FinTx[], view: View, range: DateRange) {
  const days: Record<string, number> = {};
  for (const { tx, base } of flows(accounts, txs, view, range)) {
    if (tx.kind === "income") continue;
    days[tx.occurred_on] = (days[tx.occurred_on] ?? 0) + -base;
  }
  for (const k of Object.keys(days)) days[k] = fromMinor(days[k]);
  return days;
}

export type HistoryPoint = { date: string; value: number };

/**
 * Balance over time in KES (major units), sampled at up to `points` dates.
 * "available" counts liquid accounts only, "net" counts everything less liabilities.
 */
export function balanceHistory(
  accounts: Account[], txs: FinTx[], view: View, range: DateRange, scope: "available" | "net" = "net", points = 60,
): HistoryPoint[] {
  const scoped = accounts.filter(a => inView(a.pocket, view) && (scope === "net" || ACCOUNT_KINDS[a.kind].liquid));
  const days = Math.max(0, differenceInCalendarDays(parseISO(range.to), parseISO(range.from)));
  const step = Math.max(1, Math.ceil(days / Math.max(1, points - 1)));
  const dates: string[] = [];
  for (let i = 0; i < days; i += step) dates.push(iso(addDays(parseISO(range.from), i)));
  dates.push(range.to);
  const ids = new Set(scoped.map(a => a.id));
  const relevant = txs.filter(t => ids.has(t.account_id));
  return dates.map(date => {
    const bal = balances(scoped, relevant, date);
    let sum = 0;
    for (const a of scoped) sum += toBase(bal.get(a.id) ?? 0, a);
    return { date, value: fromMinor(sum) };
  });
}

// ---------------------------------------------------------------- filtering

export type TxFilter = {
  view?: View;
  range?: DateRange;
  kind?: TxKind | "all";
  accountId?: string;
  categoryId?: string;
  q?: string;
};

export function filterTransactions(accounts: Account[], txs: FinTx[], f: TxFilter) {
  const byId = new Map(accounts.map(a => [a.id, a]));
  const q = f.q?.toLowerCase().trim();
  return txs.filter(t => {
    const a = byId.get(t.account_id);
    if (!a) return false;
    if (f.view && !inView(a.pocket, f.view)) return false;
    if (f.range && !inRange(t.occurred_on, f.range)) return false;
    if (f.kind && f.kind !== "all" && t.kind !== f.kind) return false;
    if (f.accountId && t.account_id !== f.accountId) return false;
    if (f.categoryId && t.category_id !== f.categoryId) return false;
    if (q && !`${t.description} ${t.counterparty ?? ""} ${t.notes ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
