import { Suspense, lazy, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { AlertTriangle, History, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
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

  const setTab = (id: string) => {
    const next = new URLSearchParams(params);
    next.delete("new");
    if (id === "overview") next.delete("tab"); else next.set("tab", id);
    setParams(next, { replace: true });
  };

  if (query.isPending) return <div className="space-y-4"><SkeletonBlock className="h-12 w-72" /><SkeletonBlock className="h-72 rounded-[28px]" /><SkeletonBlock className="h-40 rounded-2xl" /></div>;
  if (query.isError) return <div role="alert" className="hub-card p-6 text-sm text-destructive">Couldn't load Finance: {query.error.message}</div>;

  const fin = query.data;
  const tabFallback = <SkeletonBlock className="h-64 rounded-2xl" />;

  return (
    <>
      <BlurFade>
        <PageHeader
          title="Finance"
          subtitle="Your accounts, spending and savings, business and personal kept apart. Records only: nothing here moves real money."
          actions={<>
            <Button variant="secondary" className="rounded-full" onClick={() => setHistory(true)} disabled={fin.missing}><History className="mr-1.5 h-4 w-4" />History</Button>
            <PrivacyToggle />
          </>}
        />
      </BlurFade>

      {fin.missing && (
        <div role="status" className="mb-6 flex gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>The Finance Centre database changes haven't been applied to this project yet, so accounts and transfers are switched off. Your invoices, payments and expenses still work in the last tab.</p>
        </div>
      )}

      <Tabs value={fin.missing ? "invoices" : tab} onValueChange={setTab}>
        <div className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList className="h-auto rounded-xl bg-secondary p-1">
            {TABS.map(t => (
              <TabsTrigger key={t.id} value={t.id} disabled={fin.missing && t.id !== "invoices"} className="rounded-lg px-3.5 py-1.5 data-[state=active]:bg-card data-[state=active]:shadow-hub">{t.label}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        {tab !== "invoices" && !fin.missing && (
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
            <div role="radiogroup" aria-label="Whose money" className="flex rounded-full bg-secondary p-1">
              {VIEWS.map(v => (
                <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)}
                  className={cn("rounded-full px-3.5 py-1.5 text-sm transition-colors", view === v ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>{VIEW_LABEL[v]}</button>
              ))}
            </div>
            {tab !== "plan" && <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Date range" value={preset} onChange={e => setPreset(e.target.value as Preset | "custom")}
                className="h-10 rounded-full border border-border bg-background px-4 text-sm">
                {PRESETS.map(p => <option key={p} value={p}>{PRESET_LABEL[p]}</option>)}
                <option value="custom">Custom range…</option>
              </select>
              {preset === "custom" && <>
                <DatePicker className="w-40" value={custom.from} onChange={d => d && setCustom({ ...custom, from: d })} clearable={false} />
                <span className="text-sm text-muted-foreground">to</span>
                <DatePicker className="w-40" value={custom.to} onChange={d => d && setCustom({ ...custom, to: d })} clearable={false} />
              </>}
              {preset !== "custom" && <span className="hidden text-xs text-muted-foreground sm:inline">{format(parseISO(safeRange.from), "d MMM")} – {format(parseISO(safeRange.to), "d MMM yyyy")}</span>}
              {!rangeValid && <span role="alert" className="text-xs text-warning">Start date is after the end date, so the dates are swapped.</span>}
            </div>}
            <span className="ml-auto hidden items-center gap-1.5 text-xs text-muted-foreground md:flex"><LockKeyhole className="h-3 w-3" />Owner only</span>
          </div>
        )}

        <TabsContent value="overview" className="mt-0">
          <FinOverview data={fin} view={view} range={safeRange}
            onAddAccount={t => setAccountDialog({ template: t })} onTransfer={() => setTransfer({})} onAddTx={() => setTxDialog({})} />
        </TabsContent>
        <TabsContent value="accounts" className="mt-0">
          <FinAccounts data={fin} onAdd={() => setAccountDialog({})} onEdit={a => setAccountDialog({ account: a })}
            onReconcile={setReconcile} onTransfer={a => setTransfer({ from: a.id })} onAddTx={a => setTxDialog({ accountId: a.id })} />
        </TabsContent>
        <TabsContent value="transactions" className="mt-0">
          <FinTransactions data={fin} view={view} range={safeRange} onAddTx={() => setTxDialog({})} onTransfer={() => setTransfer({})} onEdit={t => setTxDialog({ tx: t })} />
        </TabsContent>
        <TabsContent value="plan" className="mt-0">
          {planQuery.isPending ? tabFallback : planQuery.isError
            ? <div role="alert" className="hub-card p-6 text-sm text-destructive">Couldn't load budgets and goals: {planQuery.error.message}</div>
            : <FinPlan data={fin} plan={planQuery.data} view={view} onAddToGoal={g => setTransfer({ to: g.account_id, purpose: goalPurpose(g) })} />}
        </TabsContent>
        <TabsContent value="invoices" className="mt-0">
          <Suspense fallback={tabFallback}><FinancePanel /></Suspense>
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
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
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
