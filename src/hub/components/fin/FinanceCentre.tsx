import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { AlertTriangle, CalendarDays, History, LockKeyhole } from "lucide-react";
import { Item as RadioItem } from "@radix-ui/react-radio-group";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, SkeletonBlock } from "../ui";
import { PrivacyToggle } from "../privacy";
import { DatePicker } from "../pickers";
import { BlurFade } from "../motion/blur-fade";
import {
  PRESET_LABEL, VIEW_LABEL, presetRange, type Account, type DateRange, type FinTx, type Preset, type TransferPurpose, type View,
} from "../../lib/finCentre";
import { useFinAudit, useFinData, useFinPlan } from "../../lib/finQueries";
import { AccountDialog, ReconcileDialog, TransactionDialog, TransferDialog, type AccountTemplate } from "./FinDialogs";
import { FinOverview } from "./FinOverview";
import { FinAccounts } from "./FinAccounts";
import { FinTransactions } from "./FinTransactions";
import { FinPlan } from "./FinPlan";
import type { Goal } from "../../lib/finPlan";
import "./finance.css";

// The existing invoices / payments / expenses screen, unchanged, as one tab.
const FinancePanel = lazy(() => import("../finance/FinancePanel").then(m => ({ default: m.FinancePanel })));

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "accounts", label: "Accounts" },
  { id: "transactions", label: "Transactions" },
  { id: "plan", label: "Budgets & goals" },
  { id: "invoices", label: "Invoices & expenses" },
] as const;
type TabId = typeof TABS[number]["id"];
/** What a deposit into a goal's account is, so the transfer is labelled correctly in the ledger. */
const goalPurpose = (g: Goal): TransferPurpose => (g.kind === "investment" ? "investment" : "savings");
const PRESETS: Preset[] = ["this_month", "last_month", "30d", "90d", "this_year", "all"];
const VIEWS: View[] = ["all", "business", "personal"];

export function FinanceCentre() {
  const query = useFinData();
  const planQuery = useFinPlan();
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  // Old deep links like /hub/finance?new=invoice still open the invoices screen.
  const tab: TabId = TABS.some(t => t.id === requested) ? (requested as TabId) : params.has("new") ? "invoices" : "overview";
  const legacyLink = tab === "invoices" && requested !== "invoices" && params.has("new");
  const tabScroll = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>("all");
  const [preset, setPreset] = useState<Preset | "custom">("this_month");
  const [custom, setCustom] = useState<DateRange>(presetRange("this_month"));
  const [history, setHistory] = useState(false);

  const [accountDialog, setAccountDialog] = useState<{ account?: Account | null; template?: AccountTemplate } | null>(null);
  const [txDialog, setTxDialog] = useState<{ tx?: FinTx | null; accountId?: string } | null>(null);
  const [transfer, setTransfer] = useState<{ from?: string; to?: string; purpose?: TransferPurpose } | null>(null);
  const [reconcile, setReconcile] = useState<Account | null>(null);

  const data = query.data;
  const earliest = useMemo(() => {
    if (!data) return undefined;
    const dates = [...data.accounts.map(a => a.opening_date), ...data.transactions.map(t => t.occurred_on)];
    return dates.length ? dates.reduce((m, d) => (d < m ? d : m)) : undefined;
  }, [data]);
  const range = useMemo(() => (preset === "custom" ? custom : presetRange(preset, new Date(), earliest)), [preset, custom, earliest]);
  const rangeValid = range.from <= range.to;
  const safeRange = rangeValid ? range : { from: range.to, to: range.from };
  const visibleTab = data?.missing ? "invoices" : tab;

  useEffect(() => {
    if (!legacyLink) return;
    // The invoices tab clears "new" once it opens the dialog. Keep the tab selected.
    const next = new URLSearchParams(params);
    next.set("tab", "invoices");
    setParams(next, { replace: true });
  }, [legacyLink, params, setParams]);

  useEffect(() => {
    const scroller = tabScroll.current;
    const active = scroller?.querySelector('[role="tab"][aria-selected="true"]');
    if (!scroller || !active) return;
    const viewport = scroller.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.left < viewport.left) scroller.scrollLeft += item.left - viewport.left;
    if (item.right > viewport.right) scroller.scrollLeft += item.right - viewport.right;
  }, [visibleTab, query.isPending]);

  const setTab = (id: string) => {
    const next = new URLSearchParams(params);
    next.delete("new");
    if (id === "overview") next.delete("tab"); else next.set("tab", id);
    setParams(next, { replace: true });
  };

  if (query.isPending) return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading Finance Centre</span>
      <SkeletonBlock className="h-20 w-full max-w-sm motion-reduce:animate-none" />
      <SkeletonBlock className="h-12 motion-reduce:animate-none" />
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <SkeletonBlock className="h-72 !rounded-[24px] motion-reduce:animate-none" />
        <SkeletonBlock className="h-56 !rounded-[24px] motion-reduce:animate-none lg:h-72" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TABS.slice(0, 4).map(t => <SkeletonBlock key={t.id} className="h-24 motion-reduce:animate-none" />)}
      </div>
    </div>
  );
  if (query.isError) return <div role="alert" className="fin-contrast hub-card p-6 text-sm text-destructive">Couldn't load Finance: {query.error.message}</div>;

  const fin = query.data;
  const tabFallback = <div role="status"><span className="sr-only">Loading finance tab</span><SkeletonBlock className="h-64 motion-reduce:animate-none" /></div>;
  const showView = !fin.missing && (tab === "overview" || tab === "transactions" || tab === "plan");
  const showDates = tab === "overview" || tab === "transactions";

  return (
    <>
      <BlurFade className="fin-contrast" offset={4} blur="2px">
        <PageHeader
          title="Finance Centre"
          subtitle={<span className="inline-flex items-center gap-2 text-sm"><LockKeyhole className="size-3.5 shrink-0" aria-hidden />Private ledger for business and personal money</span>}
          actions={<>
            <Button variant="outline" className="rounded-xl" onClick={() => setHistory(true)} disabled={fin.missing}><History />History</Button>
            <PrivacyToggle className="rounded-xl" />
          </>}
        />
      </BlurFade>

      {fin.missing && (
        <div role="status" className="fin-contrast mb-6 flex gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>The Finance Centre database changes haven't been applied to this project yet, so accounts and transfers are switched off. Your invoices, payments and expenses still work in the last tab.</p>
        </div>
      )}

      <Tabs value={visibleTab} onValueChange={setTab}>
        <div ref={tabScroll} className="fin-tabs-scroll fin-contrast mb-4 overflow-x-auto border-b border-border">
          <TabsList aria-label="Finance Centre" className="h-auto min-w-max justify-start gap-1 rounded-none bg-transparent p-0">
            {TABS.map(t => (
              <TabsTrigger key={t.id} value={t.id} disabled={fin.missing && t.id !== "invoices"}
                className="min-h-11 rounded-t-lg rounded-b-none border-b-2 border-transparent px-3.5 py-2.5 hover:text-foreground focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=active]:border-on-tint data-[state=active]:bg-tint data-[state=active]:text-on-tint data-[state=active]:shadow-none motion-reduce:transition-none"
              >{t.label}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        {showView && (
          <div className="fin-contrast mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <RadioGroup aria-label="Whose money" orientation="horizontal" value={view} onValueChange={v => setView(v as View)}
              className="flex max-w-full gap-1 rounded-xl bg-secondary/75 p-1"
            >
              {VIEWS.map(v => (
                <RadioItem key={v} value={v}
                  className="h-9 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:bg-card data-[state=checked]:text-foreground data-[state=checked]:shadow-sm"
                >{VIEW_LABEL[v]}</RadioItem>
              ))}
            </RadioGroup>
            {showDates && <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
              {preset !== "custom" && <span className="order-last text-xs text-muted-foreground sm:order-first">{format(parseISO(safeRange.from), "d MMM")} – {format(parseISO(safeRange.to), "d MMM yyyy")}</span>}
              <div className="relative">
                <CalendarDays aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <select aria-label="Date range" value={preset} onChange={e => setPreset(e.target.value as Preset | "custom")}
                  className="h-10 rounded-xl border border-input bg-card pl-9 pr-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {PRESETS.map(p => <option key={p} value={p}>{PRESET_LABEL[p]}</option>)}
                  <option value="custom">Custom range…</option>
                </select>
              </div>
              {preset === "custom" && <>
                <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
                  <div>
                    <label htmlFor="finance-from" className="mb-1 block text-xs text-muted-foreground">Start date</label>
                    <DatePicker id="finance-from" className="min-w-0 sm:w-36" value={custom.from} onChange={d => d && setCustom({ ...custom, from: d })} clearable={false} />
                  </div>
                  <div>
                    <label htmlFor="finance-to" className="mb-1 block text-xs text-muted-foreground">End date</label>
                    <DatePicker id="finance-to" className="min-w-0 sm:w-36" value={custom.to} onChange={d => d && setCustom({ ...custom, to: d })} clearable={false} />
                  </div>
                </div>
              </>}
              {!rangeValid && <span role="alert" className="basis-full text-xs text-warning">Start date is after the end date, so the dates are swapped.</span>}
            </div>}
          </div>
        )}

        <TabsContent value="overview" className="fin-contrast mt-0">
          <FinOverview data={fin} view={view} range={safeRange}
            onAddAccount={t => setAccountDialog({ template: t })} onTransfer={() => setTransfer({})} onAddTx={() => setTxDialog({})} />
        </TabsContent>
        <TabsContent value="accounts" className="fin-contrast mt-0">
          <FinAccounts data={fin} onAdd={() => setAccountDialog({})} onEdit={a => setAccountDialog({ account: a })}
            onReconcile={setReconcile} onTransfer={a => setTransfer({ from: a.id })} onAddTx={a => setTxDialog({ accountId: a.id })} />
        </TabsContent>
        <TabsContent value="transactions" className="fin-contrast mt-0">
          <FinTransactions data={fin} view={view} range={safeRange} onAddTx={() => setTxDialog({})} onTransfer={() => setTransfer({})} onEdit={t => setTxDialog({ tx: t })} />
        </TabsContent>
        <TabsContent value="plan" className="fin-contrast mt-0">
          {planQuery.isPending ? tabFallback : planQuery.isError
            ? <div role="alert" className="hub-card p-6 text-sm text-destructive">Couldn't load budgets and goals: {planQuery.error.message}</div>
            : <FinPlan data={fin} plan={planQuery.data} view={view} onAddToGoal={g => setTransfer({ to: g.account_id, purpose: goalPurpose(g) })} />}
        </TabsContent>
        <TabsContent value="invoices" className="mt-0">
          {legacyLink ? tabFallback : <Suspense fallback={tabFallback}><FinancePanel /></Suspense>}
        </TabsContent>
      </Tabs>

      <AccountDialog open={!!accountDialog} onOpenChange={o => !o && setAccountDialog(null)} account={accountDialog?.account} template={accountDialog?.template}
        hasTransactions={!!accountDialog?.account && fin.transactions.some(t => t.account_id === accountDialog.account!.id)} />
      <TransactionDialog open={!!txDialog} onOpenChange={o => !o && setTxDialog(null)} tx={txDialog?.tx} accounts={fin.accounts} categories={fin.categories} defaultAccountId={txDialog?.accountId} />
      <TransferDialog open={!!transfer} onOpenChange={o => !o && setTransfer(null)} accounts={fin.accounts} defaultFrom={transfer?.from} defaultTo={transfer?.to} defaultPurpose={transfer?.purpose} />
      <ReconcileDialog open={!!reconcile} onOpenChange={o => !o && setReconcile(null)} account={reconcile} transactions={fin.transactions} />
      <AuditSheet open={history} onOpenChange={setHistory} />
    </>
  );
}

const TABLE_LABEL: Record<string, string> = {
  fin_accounts: "Account", fin_transactions: "Transaction", fin_transfers: "Transfer", fin_categories: "Category", fin_reconciliations: "Reconciliation",
  fin_budgets: "Budget", fin_goals: "Goal",
};

function AuditSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const audit = useFinAudit(open);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="fin-contrast w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="text-left">
          <SheetTitle>Change history</SheetTitle>
          <SheetDescription>Every add, edit and delete in Finance, newest first. This log can't be edited.</SheetDescription>
        </SheetHeader>
        {audit.isPending ? <SkeletonBlock className="mt-6 h-48" /> : audit.isError ? <p className="mt-6 text-sm text-destructive">{audit.error.message}</p> : !audit.data.length ? <p className="mt-6 text-sm text-muted-foreground">Nothing recorded yet.</p> : (
          <ul className="mt-6 divide-y divide-border/60">
            {audit.data.map(r => {
              const row = (r.new_row ?? r.old_row ?? {}) as Record<string, unknown>;
              const what = String(row.description ?? row.name ?? row.note ?? "");
              return (
                <li key={r.id} className="py-3 text-sm">
                  <p><span className="font-medium capitalize">{r.action}</span> · {TABLE_LABEL[r.table_name] ?? r.table_name}{what && <span className="text-muted-foreground"> · {what.slice(0, 60)}</span>}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{format(parseISO(r.at), "d MMM yyyy, HH:mm")}</p>
                </li>
              );
            })}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  );
}
