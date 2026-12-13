import { Suspense, lazy, useMemo } from "react";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, Landmark, Percent, PiggyBank, Plus, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Money, PrivateBlur } from "../privacy";
import { SkeletonBlock, StatTile } from "../ui";
import {
  ACCOUNT_KINDS, balanceHistory, categoryBreakdown, dailySpend, inView, balances, monthlySeries, summarise, toBase,
  type DateRange, type View,
} from "../../lib/finCentre";
import type { FinData } from "../../lib/finQueries";
import { fromMinor } from "../../lib/money";
import { usePrivacy } from "../../lib/privacy";
import type { AccountTemplate } from "./FinDialogs";

// Recharts loads only when someone opens Finance.
const CashFlowChart = lazy(() => import("./FinCharts").then(m => ({ default: m.CashFlowChart })));
const BalanceChart = lazy(() => import("./FinCharts").then(m => ({ default: m.BalanceChart })));
const CategoryDonut = lazy(() => import("./FinCharts").then(m => ({ default: m.CategoryDonut })));
const SpendHeatmap = lazy(() => import("./FinCharts").then(m => ({ default: m.SpendHeatmap })));

const chartFallback = <SkeletonBlock className="h-56 motion-reduce:animate-none" />;
const tileClass = "min-w-0 !shadow-none [&_.hub-label]:font-medium [&>div:nth-child(2)]:text-lg [&>div:nth-child(2)]:sm:text-2xl";

const STARTERS: { label: string; hint: string; t: AccountTemplate }[] = [
  { label: "Business bank account", hint: "Where client money lands", t: { name: "Business account", kind: "bank", pocket: "business" } },
  { label: "M-Pesa", hint: "Day-to-day spending", t: { name: "M-Pesa", kind: "mpesa", pocket: "personal", institution: "Safaricom" } },
  { label: "Personal savings", hint: "Money you don't touch", t: { name: "Savings", kind: "savings", pocket: "personal" } },
  { label: "Emergency fund", hint: "3–6 months of costs", t: { name: "Emergency fund", kind: "savings", pocket: "personal" } },
  { label: "Money market fund", hint: "Grow idle cash", t: { name: "Money market fund", kind: "money_market", pocket: "personal" } },
  { label: "Investments", hint: "Stocks, T-bills, SACCO", t: { name: "Investments", kind: "investment", pocket: "personal" } },
];

function Delta({ current, previous, goodWhenUp = true, label }: { current: number; previous: number; goodWhenUp?: boolean; label: string }) {
  const { hidden } = usePrivacy();
  if (hidden) return <span>Change hidden</span>;
  if (!previous) return <span>No earlier data</span>;
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 100);
  const up = pct >= 0;
  const good = pct === 0 ? true : up === goodWhenUp;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span className={cn("hub-tabular inline-flex items-center gap-1 font-medium", good ? "text-emerald-800 dark:text-emerald-300" : "text-warning")}>
        <Icon className="size-3.5" aria-hidden />{up ? "+" : ""}{pct}%
      </span>
      {label}
    </span>
  );
}

export function FinOverview({ data, view, range, onAddAccount, onTransfer, onAddTx }: {
  data: FinData; view: View; range: DateRange;
  onAddAccount: (t?: AccountTemplate) => void; onTransfer: () => void; onAddTx: () => void;
}) {
  const { accounts, categories, transactions } = data;
  const { hidden } = usePrivacy();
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
      { id: "business", label: "Business", color: "var(--fin-flow-in)", value: 0 },
      { id: "personal", label: "Personal cash", color: "var(--fin-flow-out)", value: 0 },
      { id: "growing", label: "Savings & investments", color: "var(--fin-savings)", value: 0 },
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
      <section className="hub-card !rounded-[24px] p-5 sm:p-8">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-tint text-on-tint"><Wallet className="h-5 w-5" /></span>
        <h2 className="mt-4 text-xl font-semibold tracking-tight">Set up your accounts</h2>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">Add the places you keep money and their opening balances.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STARTERS.map(x => (
            <button key={x.label} type="button" onClick={() => onAddAccount(x.t)} className="hub-card-interactive flex items-center justify-between gap-3 rounded-xl border border-border p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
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
    <div className="space-y-4 sm:space-y-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="fin-hero min-w-0 rounded-[24px] border border-white/10 p-5 shadow-hub sm:p-7" aria-labelledby="fin-available">
          <h2 id="fin-available" className="flex items-center gap-2 text-sm font-medium text-[#f3c4a5]"><Wallet className="size-4" aria-hidden />Available now</h2>
          <p className="mt-2.5 text-[clamp(1.8rem,5.5vw,3.5rem)] font-semibold leading-none tracking-[-0.045em]"><Money className="fin-amount" value={fromMinor(s.available)} /></p>
          <p className="mt-3 max-w-md text-sm leading-snug text-white/70">Bank, M-Pesa, cash, savings and money market balances.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button className="fin-hero-action rounded-xl ring-offset-[#201d1a] motion-reduce:transition-none" onClick={onAddTx}><Plus />Add transaction</Button>
            <Button variant="outline" className="rounded-xl border-white/40 bg-transparent text-white ring-offset-[#201d1a] hover:bg-white/10 hover:text-white motion-reduce:transition-none" onClick={onTransfer}><ArrowLeftRight />Transfer</Button>
          </div>
          <dl className="mt-6 grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_minmax(0,1.2fr)] gap-2 border-t border-white/15 pt-4 sm:gap-3">
            <div className="min-w-0"><dt className="flex items-center gap-1.5 text-xs text-white/70"><PiggyBank className="size-3.5 shrink-0 text-[#c1ccac]" aria-hidden />Invested</dt><dd className="mt-1 text-sm font-semibold sm:text-lg"><Money className="fin-amount" value={fromMinor(s.invested)} /></dd></div>
            <div className="min-w-0"><dt className="flex items-center gap-1.5 text-xs text-white/70"><ArrowDownRight className="size-3.5 shrink-0 text-[#f3c4a5]" aria-hidden />Owed</dt><dd className="mt-1 text-sm font-semibold sm:text-lg"><Money className="fin-amount" value={fromMinor(s.liabilities)} /></dd></div>
            <div className="min-w-0"><dt className="flex items-center gap-1.5 text-xs text-white/70"><Landmark className="size-3.5 shrink-0" aria-hidden />Net position</dt><dd className="mt-1 text-sm font-semibold sm:text-lg"><Money className="fin-amount" value={fromMinor(s.netPosition)} /></dd></div>
          </dl>
        </section>

        <section className="fin-chart hub-card min-w-0 !rounded-[24px] !shadow-none p-5 sm:p-6" aria-labelledby="fin-allocation">
          <h2 id="fin-allocation" className="text-lg font-semibold tracking-tight">Where your money sits</h2>
          <p className="mt-1 text-sm text-muted-foreground">Positive balances across {view === "all" ? "all accounts" : `your ${view} accounts`}.</p>
          {pots.total > 0 ? (
            <>
              <PrivateBlur quiet className="mt-5">
                <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
                  {pots.groups.filter(g => g.value > 0).map(g => <span key={g.id} className="min-w-0" style={{ flexGrow: g.value, flexBasis: 0, background: g.color }} />)}
                </div>
              </PrivateBlur>
              <ul className="mt-3 divide-y divide-border/70">
                {pots.groups.map(g => (
                  <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5 text-sm">
                    <span className="flex items-center gap-2"><i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: g.color }} />{g.label}</span>
                    <span className="flex flex-wrap items-baseline justify-end gap-x-2 text-right">
                      {!hidden && <span className="hub-tabular text-xs text-muted-foreground">{Math.round((g.value / pots.total) * 100)}%</span>}
                      <Money value={fromMinor(g.value)} className="font-medium" />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="mt-5 text-sm text-muted-foreground">Add opening balances to see how your money is split.</p>}
        </section>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile className={tileClass} label={incomeLabel} icon={ArrowUpRight} hint={<Delta current={s.income} previous={prev.income} label="vs previous" />}><Money className="fin-amount" value={fromMinor(s.income)} /></StatTile>
        <StatTile className={tileClass} label="Money out" icon={ArrowDownRight} hint={<Delta current={s.expenses} previous={prev.expenses} goodWhenUp={false} label="vs previous" />}><Money className="fin-amount" value={fromMinor(s.expenses)} /></StatTile>
        <StatTile className={tileClass} label={netLabel} icon={Wallet} warn={s.net < 0} hint={<Delta current={s.net} previous={prev.net} label="vs previous" />}><Money className="fin-amount" value={fromMinor(s.net)} /></StatTile>
        <StatTile className={tileClass} label={view === "business" ? "Profit margin" : "Savings rate"} icon={Percent} warn={rate !== null && rate < 0}
          hint={rate === null ? "Needs some income in this period" : rate < 0 ? "Spending more than coming in" : "Share of income you kept"}>
          <span className="hub-tabular">{rate === null ? "—" : hidden ? "••••" : `${Math.round(rate * 100)}%`}</span>
        </StatTile>
      </div>
      {s.adjustments !== 0 && <p className="text-xs text-muted-foreground">Reconciliation adjustments of <Money value={fromMinor(s.adjustments)} /> in this period are not counted as income or spending. See them under Transactions.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="hub-card min-w-0 !shadow-none p-4 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Cash flow</h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">Monthly income and spending, excluding internal transfers.</p>
          <Suspense fallback={chartFallback}><CashFlowChart data={months} /></Suspense>
        </section>
        <section className="hub-card min-w-0 !shadow-none p-4 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Net position over time</h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">Everything you hold, less what you owe.</p>
          <Suspense fallback={chartFallback}><BalanceChart data={history} label="Net position" /></Suspense>
        </section>
        <section className="hub-card min-w-0 !shadow-none p-4 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Spending by category</h2>
          <Suspense fallback={chartFallback}><CategoryDonut slices={slices} /></Suspense>
        </section>
        <section className="hub-card min-w-0 !shadow-none p-4 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Daily spending</h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">Each square is a day, arranged in columns by week.</p>
          <Suspense fallback={chartFallback}><SpendHeatmap days={spend} range={range} /></Suspense>
        </section>
      </div>
    </div>
  );
}
