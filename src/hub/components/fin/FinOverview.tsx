import { Suspense, lazy, useMemo } from "react";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, Landmark, LockKeyhole, PiggyBank, Plus, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Money } from "../privacy";
import { SkeletonBlock, StatTile } from "../ui";
import {
  ACCOUNT_KINDS, VIEW_LABEL, balanceHistory, categoryBreakdown, dailySpend, inView, balances, monthlySeries, summarise, toBase,
  type DateRange, type View,
} from "../../lib/finCentre";
import type { FinData } from "../../lib/finQueries";
import { fromMinor } from "../../lib/money";
import type { AccountTemplate } from "./FinDialogs";

// Recharts loads only when someone opens Finance.
const CashFlowChart = lazy(() => import("./FinCharts").then(m => ({ default: m.CashFlowChart })));
const BalanceChart = lazy(() => import("./FinCharts").then(m => ({ default: m.BalanceChart })));
const CategoryDonut = lazy(() => import("./FinCharts").then(m => ({ default: m.CategoryDonut })));
const SpendHeatmap = lazy(() => import("./FinCharts").then(m => ({ default: m.SpendHeatmap })));

const chartFallback = <SkeletonBlock className="h-56 rounded-2xl" />;

const STARTERS: { label: string; hint: string; t: AccountTemplate }[] = [
  { label: "Business bank account", hint: "Where client money lands", t: { name: "Business account", kind: "bank", pocket: "business" } },
  { label: "M-Pesa", hint: "Day-to-day spending", t: { name: "M-Pesa", kind: "mpesa", pocket: "personal", institution: "Safaricom" } },
  { label: "Personal savings", hint: "Money you don't touch", t: { name: "Savings", kind: "savings", pocket: "personal" } },
  { label: "Emergency fund", hint: "3–6 months of costs", t: { name: "Emergency fund", kind: "savings", pocket: "personal" } },
  { label: "Money market fund", hint: "Grow idle cash", t: { name: "Money market fund", kind: "money_market", pocket: "personal" } },
  { label: "Investments", hint: "Stocks, T-bills, SACCO", t: { name: "Investments", kind: "investment", pocket: "personal" } },
];

function Delta({ current, previous, goodWhenUp = true, label }: { current: number; previous: number; goodWhenUp?: boolean; label: string }) {
  if (!previous) return <span className="text-muted-foreground">{label}: no earlier data</span>;
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 100);
  const up = pct >= 0;
  const good = pct === 0 ? true : up === goodWhenUp;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-1", good ? "text-on-tint" : "text-warning")}>
      <Icon className="h-3 w-3" aria-hidden />{up ? "+" : ""}{pct}% <span className="text-muted-foreground">{label}</span>
    </span>
  );
}

export function FinOverview({ data, view, range, onAddAccount, onTransfer, onAddTx }: {
  data: FinData; view: View; range: DateRange;
  onAddAccount: (t?: AccountTemplate) => void; onTransfer: () => void; onAddTx: () => void;
}) {
  const { accounts, categories, transactions } = data;
  const s = useMemo(() => summarise(accounts, transactions, view, range), [accounts, transactions, view, range]);
  const prevRange = useMemo(() => {
    const len = differenceInCalendarDays(parseISO(range.to), parseISO(range.from)) + 1;
    const to = addDays(parseISO(range.from), -1);
    return { from: format(addDays(to, -(len - 1)), "yyyy-MM-dd"), to: format(to, "yyyy-MM-dd") };
  }, [range]);
  const prev = useMemo(() => summarise(accounts, transactions, view, prevRange, prevRange.to), [accounts, transactions, view, prevRange]);
  const months = useMemo(() => monthlySeries(accounts, transactions, view, range), [accounts, transactions, view, range]);
  const history = useMemo(() => balanceHistory(accounts, transactions, view, range, "net"), [accounts, transactions, view, range]);
  const slices = useMemo(() => categoryBreakdown(accounts, categories, transactions, view, range), [accounts, categories, transactions, view, range]);
  const spend = useMemo(() => dailySpend(accounts, transactions, view, range), [accounts, transactions, view, range]);

  // Where the money sits: positive balances only, grouped the way you think about them.
  const pots = useMemo(() => {
    const bal = balances(accounts.filter(a => !a.archived_at), transactions);
    const groups = [
      { id: "business", label: "Business", color: "#e65c00", value: 0 },
      { id: "personal", label: "Personal cash", color: "#3366cc", value: 0 },
      { id: "growing", label: "Savings & investments", color: "#14a37f", value: 0 },
    ];
    for (const a of accounts) {
      if (a.archived_at || !inView(a.pocket, view) || ACCOUNT_KINDS[a.kind].liability) continue;
      const base = toBase(bal.get(a.id) ?? 0, a);
      if (base <= 0) continue;
      const growing = a.kind === "savings" || a.kind === "money_market" || a.kind === "sacco" || a.kind === "investment";
      groups[growing ? 2 : a.pocket === "business" ? 0 : 1].value += base;
    }
    const total = groups.reduce((t, g) => t + g.value, 0);
    return { groups, total };
  }, [accounts, transactions, view]);

  const live = accounts.filter(a => !a.archived_at);
  if (!live.length) {
    return (
      <section className="hub-card !rounded-[28px] p-6 sm:p-8">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-tint text-on-tint"><Wallet className="h-5 w-5" /></span>
        <h2 className="mt-4 text-xl font-semibold tracking-tight">Start with the pots your money sits in</h2>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">Add each place you keep money, with what's in it today. Once business, personal and savings are separate, you can see what you really have, what you spend, and what you keep.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STARTERS.map(x => (
            <button key={x.label} type="button" onClick={() => onAddAccount(x.t)} className="hub-card-interactive flex items-center justify-between gap-3 rounded-2xl border border-border/70 p-4 text-left">
              <span><span className="block text-sm font-medium">{x.label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{x.hint}</span></span>
              <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
        <Button variant="outline" className="mt-5 rounded-full" onClick={() => onAddAccount()}>Add something else</Button>
      </section>
    );
  }

  const incomeLabel = view === "business" ? "Revenue in" : "Money in";
  const netLabel = view === "business" ? "Net profit" : "Kept";
  const rate = s.savingsRate;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="relative isolate overflow-hidden rounded-[28px] border border-white/10 bg-[#141a1a] p-6 text-white shadow-hub-lg sm:p-8">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-32 -z-10 h-96 w-96 rounded-full bg-orange-500/15 blur-3xl" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-white/70"><Wallet className="h-4 w-4" />{VIEW_LABEL[view]} · available now</span>
            <span className="flex items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-1 text-[11px] text-white/70"><LockKeyhole className="h-3 w-3" />Owner only</span>
          </div>
          <p className="mt-6 break-words text-4xl font-semibold tracking-tight sm:text-5xl"><Money value={fromMinor(s.available)} /></p>
          <p className="mt-2 text-xs text-white/60">Cash you can spend today: bank, M-Pesa, cash, savings and money market funds.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button className="rounded-full" onClick={onAddTx}><Plus className="mr-2 h-4 w-4" />Add transaction</Button>
            <Button variant="outline" className="rounded-full border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white" onClick={onTransfer}><ArrowLeftRight className="mr-2 h-4 w-4" />Transfer</Button>
          </div>
          <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-white/15 pt-5">
            <div><dt className="flex items-center gap-1.5 text-xs text-white/60"><PiggyBank className="h-3.5 w-3.5 text-teal-300" />Invested</dt><dd className="mt-1.5 text-base font-semibold sm:text-lg"><Money value={fromMinor(s.invested)} /></dd></div>
            <div><dt className="flex items-center gap-1.5 text-xs text-white/60"><ArrowDownRight className="h-3.5 w-3.5 text-orange-300" />Owed</dt><dd className="mt-1.5 text-base font-semibold sm:text-lg"><Money value={fromMinor(s.liabilities)} /></dd></div>
            <div><dt className="flex items-center gap-1.5 text-xs text-white/60"><Landmark className="h-3.5 w-3.5 text-white/70" />Net position</dt><dd className="mt-1.5 text-base font-semibold sm:text-lg"><Money value={fromMinor(s.netPosition)} /></dd></div>
          </dl>
        </section>

        <section className="hub-card !rounded-[28px] p-6">
          <h2 className="font-semibold">Where your money sits</h2>
          <p className="mt-1 text-xs text-muted-foreground">Business, spending money and money that's growing, kept apart.</p>
          {pots.total > 0 ? (
            <>
              <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-secondary" role="img" aria-label="Share of money by pot">
                {pots.groups.filter(g => g.value > 0).map(g => <span key={g.id} style={{ width: `${(g.value / pots.total) * 100}%`, background: g.color }} />)}
              </div>
              <ul className="mt-5 space-y-3">
                {pots.groups.map(g => (
                  <li key={g.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />{g.label}</span>
                    <span className="hub-tabular text-xs text-muted-foreground">{Math.round((g.value / pots.total) * 100)}%<span className="ml-2 text-sm font-medium text-foreground"><Money value={fromMinor(g.value)} /></span></span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="mt-5 text-sm text-muted-foreground">Add opening balances to see how your money is split.</p>}
        </section>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={incomeLabel} icon={ArrowUpRight} hint={<Delta current={s.income} previous={prev.income} label="vs previous" />}><Money value={fromMinor(s.income)} /></StatTile>
        <StatTile label="Money out" icon={ArrowDownRight} hint={<Delta current={s.expenses} previous={prev.expenses} goodWhenUp={false} label="vs previous" />}><Money value={fromMinor(s.expenses)} /></StatTile>
        <StatTile label={netLabel} warn={s.net < 0} hint={<Delta current={s.net} previous={prev.net} label="vs previous" />}><Money value={fromMinor(s.net)} /></StatTile>
        <StatTile label={view === "business" ? "Profit margin" : "Savings rate"} warn={rate !== null && rate < 0}
          hint={rate === null ? "Needs some income in this period" : rate < 0 ? "Spending more than coming in" : "Share of income you kept"}>
          {rate === null ? "—" : `${Math.round(rate * 100)}%`}
        </StatTile>
      </div>
      {s.adjustments !== 0 && <p className="text-xs text-muted-foreground">Reconciliation adjustments of <Money value={fromMinor(s.adjustments)} /> in this period are not counted as income or spending. See them under Transactions.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="hub-card min-w-0 p-5 sm:p-6">
          <h2 className="font-semibold">Money in vs money out</h2>
          <p className="mb-4 mt-1 text-xs text-muted-foreground">By month. Transfers between your own accounts are left out.</p>
          <Suspense fallback={chartFallback}><CashFlowChart data={months} /></Suspense>
        </section>
        <section className="hub-card min-w-0 p-5 sm:p-6">
          <h2 className="font-semibold">Net position over time</h2>
          <p className="mb-4 mt-1 text-xs text-muted-foreground">Everything you hold, less what you owe.</p>
          <Suspense fallback={chartFallback}><BalanceChart data={history} label="Net position" /></Suspense>
        </section>
        <section className="hub-card min-w-0 p-5 sm:p-6">
          <h2 className="font-semibold">Where it goes</h2>
          <p className="mb-4 mt-1 text-xs text-muted-foreground">Spending by category in this period.</p>
          <Suspense fallback={chartFallback}><CategoryDonut slices={slices} /></Suspense>
        </section>
        <section className="hub-card min-w-0 p-5 sm:p-6">
          <h2 className="font-semibold">Spending days</h2>
          <p className="mb-4 mt-1 text-xs text-muted-foreground">One square per day. Darker means you spent more.</p>
          <Suspense fallback={chartFallback}><SpendHeatmap days={spend} range={range} /></Suspense>
        </section>
      </div>
    </div>
  );
}
