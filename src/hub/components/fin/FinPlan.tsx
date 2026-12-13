import { useMemo, useState } from "react";
import { addMonths, format, parseISO } from "date-fns";
import { toast } from "sonner";
import {
  AlertTriangle, Archive, ArchiveRestore, ChevronLeft, ChevronRight, MoreHorizontal, Pencil, PiggyBank, Plus,
  ShieldCheck, ShoppingBag, Target, Trash2, TrendingUp, ArrowLeftRight, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Money, PrivateBlur } from "../privacy";
import { EmptyState, Pill } from "../ui";
import { VIEW_LABEL, type View } from "../../lib/finCentre";
import {
  GOAL_KINDS, averageMonthlySpend, budgetProgress, categoryAverages, goalProgress,
  type Budget, type BudgetRow, type Goal, type GoalKind, type GoalProgress,
} from "../../lib/finPlan";
import { useFinPlanAction, type FinData, type FinPlanData } from "../../lib/finQueries";
import { fromMinor } from "../../lib/money";
import { usePrivacy } from "../../lib/privacy";
import { BudgetDialog, GoalDialog, type GoalTemplate } from "./FinPlanDialogs";

const GOAL_ICON: Record<GoalKind, LucideIcon> = { emergency: ShieldCheck, savings: PiggyBank, investment: TrendingUp, purchase: ShoppingBag };

/** Rounds a suggestion to a figure a person would actually pick. */
const tidy = (cents: number) => {
  const major = fromMinor(cents);
  const step = major >= 10000 ? 1000 : major >= 1000 ? 500 : 100;
  return Math.ceil(major / step) * step;
};

function Bar({ pct, tone, label }: { pct: number; tone: "ok" | "warn" | "over" | "done"; label: string }) {
  const width = Math.max(0, Math.min(1, pct)) * 100;
  return (
    <PrivateBlur quiet>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)} className="h-2 overflow-hidden rounded-full bg-secondary">
        <div className={cn("h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none",
          tone === "over" ? "bg-warning" : tone === "warn" ? "bg-amber-600 dark:bg-amber-400" : tone === "done" ? "bg-emerald-700 dark:bg-emerald-400" : "bg-on-tint")}
          style={{ width: `${width}%` }} />
      </div>
    </PrivateBlur>
  );
}

export function FinPlan({ data, plan, view, onAddToGoal }: {
  data: FinData; plan: FinPlanData; view: View; onAddToGoal: (goal: Goal) => void;
}) {
  const { accounts, categories, transactions } = data;
  const action = useFinPlanAction();
  const thisMonth = format(new Date(), "yyyy-MM");
  const [month, setMonth] = useState(thisMonth);
  const [budgetDialog, setBudgetDialog] = useState<{ budget?: Budget | null } | null>(null);
  const [goalDialog, setGoalDialog] = useState<{ goal?: Goal | null; template?: GoalTemplate } | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const budgetedIds = useMemo(() => new Set(plan.budgets.map(b => b.category_id)), [plan.budgets]);
  const progress = useMemo(
    () => budgetProgress(accounts, categories, transactions, plan.budgets, view, new Date(), month),
    [accounts, categories, transactions, plan.budgets, view, month],
  );
  const averages = useMemo(() => categoryAverages(accounts, transactions, view), [accounts, transactions, view]);
  const avgSpend = useMemo(() => averageMonthlySpend(accounts, transactions, view), [accounts, transactions, view]);
  const names = useMemo(() => new Map(accounts.map(a => [a.id, a.name])), [accounts]);

  const goals = useMemo(() => plan.goals.map(g => ({ goal: g, p: goalProgress(g, accounts, transactions) })), [plan.goals, accounts, transactions]);
  const liveGoals = goals.filter(g => !g.goal.archived_at);
  // Progress is an account's whole balance, so two goals in one account would each claim all of it.
  const sharedAccounts = new Set(liveGoals.map(g => g.goal.account_id).filter((id, i, all) => all.indexOf(id) !== i));
  const archivedGoals = goals.filter(g => g.goal.archived_at);

  if (plan.missing) {
    return (
      <div role="status" className="flex gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>The budgets and goals database changes haven't been applied to this project yet. Everything else in Finance still works.</p>
      </div>
    );
  }

  const fail = (e: Error) => toast.error(e.message);
  const monthDate = parseISO(`${month}-01`);
  const over = progress.rows.filter(r => r.status === "over").length;
  const warn = progress.rows.filter(r => r.status === "warn").length;
  const totalPct = progress.totalLimit ? progress.totalSpent / progress.totalLimit : 0;

  const removeBudget = (r: BudgetRow) => {
    if (!window.confirm(`Remove the ${r.name} budget? Your transactions stay exactly as they are.`)) return;
    action.mutate({ kind: "delete-budget", id: r.budgetId }, { onSuccess: () => toast.success("Budget removed"), onError: fail });
  };

  // Starting point: the biggest categories you actually spend in, rounded to a tidy figure.
  const suggestions = [...averages.entries()]
    .filter(([id, cents]) => cents > 0 && !budgetedIds.has(id) && categories.some(c => c.id === id && c.kind === "expense" && !c.archived_at))
    .sort((a, b) => b[1] - a[1]).slice(0, 5);
  async function applySuggestions() {
    try {
      for (const [categoryId, cents] of suggestions) await action.mutateAsync({ kind: "budget", categoryId, amount: tidy(cents) });
      toast.success(`${suggestions.length} budgets set from your last three months`);
    } catch (e) { fail(e as Error); }
  }

  const toggleArchive = (g: Goal) => action.mutate({ kind: "archive-goal", id: g.id, archived: !g.archived_at }, {
    onSuccess: () => toast.success(g.archived_at ? "Goal restored" : "Goal archived"), onError: fail,
  });
  const removeGoal = (g: Goal) => {
    if (!window.confirm(`Delete the goal "${g.name}"? The account and its money are not affected.`)) return;
    action.mutate({ kind: "delete-goal", id: g.id }, { onSuccess: () => toast.success("Goal deleted"), onError: fail });
  };

  const needsEmergency = avgSpend > 0 && !plan.goals.some(g => g.kind === "emergency" && !g.archived_at);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {/* ------------------------------------------------------------ budgets */}
      <section className="hub-card min-w-0 !shadow-none p-4 sm:p-6" aria-labelledby="fp-budgets">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="fp-budgets" className="text-xl font-semibold tracking-tight">Monthly budgets</h2>
            <p className="mt-1 text-sm text-muted-foreground">{view === "all" ? "All spending" : `${VIEW_LABEL[view]} spending`}, excluding internal transfers.</p>
          </div>
          {!!progress.rows.length && <Button className="fin-primary rounded-xl" onClick={() => setBudgetDialog({})}><Plus />Set a budget</Button>}
        </div>
        <div className="mt-4 inline-flex max-w-full items-center rounded-xl border border-border">
          <Button variant="ghost" size="icon" className="size-9 shrink-0 rounded-l-xl rounded-r-none" aria-label="Previous month" onClick={() => setMonth(format(addMonths(monthDate, -1), "yyyy-MM"))}><ChevronLeft /></Button>
          <span className="hub-tabular px-2 text-center text-sm font-medium" aria-live="polite">{format(monthDate, "MMMM yyyy")}</span>
          <Button variant="ghost" size="icon" className="size-9 shrink-0 rounded-l-none rounded-r-xl" aria-label="Next month" disabled={month >= thisMonth} onClick={() => setMonth(format(addMonths(monthDate, 1), "yyyy-MM"))}><ChevronRight /></Button>
        </div>

        {!progress.rows.length ? (
          <div className="mt-4 rounded-xl border border-dashed border-border">
            <EmptyState icon={Target} title="No budgets yet"
              description="Give a spending category a monthly limit to see how much you have left."
              action={<div className="flex flex-wrap justify-center gap-2">
                <Button className="fin-primary rounded-xl" onClick={() => setBudgetDialog({})}><Plus />Set a budget</Button>
                {suggestions.length > 0 && <Button variant="secondary" className="h-auto min-h-10 whitespace-normal rounded-xl" onClick={applySuggestions} disabled={action.isPending}>Start from my top {suggestions.length} categories</Button>}
              </div>} />
          </div>
        ) : (
          <>
            <div className="mt-4 rounded-2xl border border-border/80 bg-background/60 p-4">
              <p className="text-sm font-medium text-muted-foreground">Spent from budgets</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <Money className="fin-amount text-2xl font-semibold tracking-tight" value={fromMinor(progress.totalSpent)} />
                <span className="text-sm text-muted-foreground">of <Money className="fin-amount" value={fromMinor(progress.totalLimit)} /></span>
              </p>
              <div className="mt-3"><Bar pct={totalPct} tone={totalPct > 1 ? "over" : "ok"} label="All budgets combined" /></div>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {over > 0 ? <span className="font-medium text-warning">{over} over budget. </span> : null}
                {warn > 0 ? <span className="font-medium text-amber-800 dark:text-amber-300">{warn} on pace to go over. </span> : null}
                {over === 0 && warn === 0 ? "Everything is within its limit. " : null}
                {progress.unbudgeted > 0 ? <>Spending outside any budget: <Money value={fromMinor(progress.unbudgeted)} />.</> : null}
              </p>
            </div>

            <ul className="mt-3 divide-y divide-border/70">
              {progress.rows.map(r => {
                const budget = plan.budgets.find(b => b.id === r.budgetId)!;
                const closed = month < thisMonth;
                return (
                  <li key={r.budgetId} className="py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          <span className="break-words [overflow-wrap:anywhere]">{r.name}</span>
                          {r.status === "over" && <Pill tone="warning" className="whitespace-normal"><span>Over by <Money className="fin-amount" value={fromMinor(-r.remaining)} /></span></Pill>}
                          {r.status === "warn" && <Pill className="whitespace-normal bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200">On pace to go over</Pill>}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground"><Money className="fin-amount font-semibold text-foreground" value={fromMinor(r.spent)} /> of <Money className="fin-amount" value={fromMinor(r.limit)} /></p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="-mr-1 size-9 shrink-0 rounded-lg" aria-label={`Actions for ${r.name} budget`}><MoreHorizontal /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl">
                          <DropdownMenuItem onSelect={() => setBudgetDialog({ budget })}><Pencil className="mr-2 h-4 w-4" />Change limit</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive" onSelect={() => removeBudget(r)}><Trash2 className="mr-2 h-4 w-4" />Remove budget</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="mt-2"><Bar pct={r.pct} tone={r.status} label={`${r.name} budget used`} /></div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {r.status !== "over" && <><Money className="fin-amount" value={fromMinor(r.remaining)} /> left</>}
                      {!closed && r.status === "warn" && <> · at this pace you'll spend about <Money value={fromMinor(r.projected)} /> by month end</>}
                    </p>
                  </li>
                );
              })}
            </ul>
            {suggestions.length > 0 && (
              <p className="border-t border-border/70 pt-3 text-xs text-muted-foreground">
                You also spend in {suggestions.length} {suggestions.length === 1 ? "category" : "categories"} with no budget.{" "}
                <button type="button" className="rounded font-medium text-foreground underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setBudgetDialog({})}>Add another</button>
              </p>
            )}
          </>
        )}
      </section>

      {/* ------------------------------------------------------------ goals */}
      <section className="hub-card min-w-0 !shadow-none p-4 sm:p-6" aria-labelledby="fp-goals">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="fp-goals" className="text-xl font-semibold tracking-tight">Savings and investment goals</h2>
            <p className="mt-1 text-sm text-muted-foreground">Progress follows the balance of the linked account.</p>
          </div>
          {(liveGoals.length > 0 || needsEmergency) && <Button className="fin-primary rounded-xl" onClick={() => setGoalDialog({})}><Plus />Add a goal</Button>}
        </div>

        {needsEmergency && (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-on-tint/25 bg-tint/65 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-card text-on-tint"><ShieldCheck className="size-5" aria-hidden /></span>
            <div className="min-w-0">
              <h3 className="font-semibold">Build an emergency fund</h3>
              <p className="mt-1 text-sm text-muted-foreground">You spend about <Money className="fin-amount" value={fromMinor(avgSpend)} /> a month.</p>
              <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <div><dt className="text-xs text-muted-foreground">3 months</dt><dd><Money className="fin-amount font-semibold" value={tidy(avgSpend * 3)} /></dd></div>
                <div><dt className="text-xs text-muted-foreground">6 months</dt><dd><Money className="fin-amount font-semibold" value={tidy(avgSpend * 6)} /></dd></div>
              </dl>
              <Button variant="outline" className="mt-3 h-auto min-h-9 whitespace-normal rounded-xl" onClick={() => setGoalDialog({ template: { name: "Emergency fund", kind: "emergency", target: tidy(avgSpend * 3) } })}>Set a 3-month target</Button>
            </div>
          </div>
        )}

        {!liveGoals.length && !needsEmergency ? (
          <div className="mt-4 rounded-xl border border-dashed border-border"><EmptyState icon={PiggyBank} title="No goals yet" description="Name something you're saving for, pick the account it lives in, and set a target."
            action={<Button className="fin-primary rounded-xl" onClick={() => setGoalDialog({})}><Plus />Add a goal</Button>} /></div>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            {liveGoals.map(({ goal, p }) => <GoalCard key={goal.id} goal={goal} p={p} account={names.get(goal.account_id) ?? "Account"} shared={sharedAccounts.has(goal.account_id)}
              onAdd={() => onAddToGoal(goal)} onEdit={() => setGoalDialog({ goal })} onArchive={() => toggleArchive(goal)} onDelete={() => removeGoal(goal)} />)}
          </ul>
        )}

        {archivedGoals.length > 0 && (
          <div className="mt-5">
            <button type="button" aria-expanded={showArchived} className="rounded text-xs font-medium text-muted-foreground underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setShowArchived(s => !s)}>
              {showArchived ? "Hide" : "Show"} {archivedGoals.length} archived
            </button>
            {showArchived && (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                {archivedGoals.map(({ goal, p }) => <GoalCard key={goal.id} goal={goal} p={p} account={names.get(goal.account_id) ?? "Account"} shared={false}
                  onAdd={() => onAddToGoal(goal)} onEdit={() => setGoalDialog({ goal })} onArchive={() => toggleArchive(goal)} onDelete={() => removeGoal(goal)} />)}
              </ul>
            )}
          </div>
        )}
      </section>

      <BudgetDialog open={!!budgetDialog} onOpenChange={o => !o && setBudgetDialog(null)} budget={budgetDialog?.budget}
        categories={categories} budgetedIds={budgetedIds} averages={averages} />
      <GoalDialog open={!!goalDialog} onOpenChange={o => !o && setGoalDialog(null)} goal={goalDialog?.goal} template={goalDialog?.template} accounts={accounts} />
    </div>
  );
}

function GoalCard({ goal, p, account, shared, onAdd, onEdit, onArchive, onDelete }: {
  goal: Goal; p: GoalProgress; account: string; shared: boolean; onAdd: () => void; onEdit: () => void; onArchive: () => void; onDelete: () => void;
}) {
  const { hidden } = usePrivacy();
  const Icon = GOAL_ICON[goal.kind];
  const eta = p.etaDate ? format(parseISO(p.etaDate), "MMM yyyy") : null;
  const due = goal.target_date ? format(parseISO(goal.target_date), "d MMM yyyy") : null;
  return (
    <li className="flex min-w-0 flex-col rounded-2xl border border-border/80 bg-background/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tint text-on-tint"><Icon className="h-4 w-4" /></span>
          <div className="min-w-0">
            <h3 className="break-words font-semibold leading-snug [overflow-wrap:anywhere]">{goal.name}</h3>
            <p className="mt-1 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">{GOAL_KINDS[goal.kind]} · {account}</p>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="-mr-1 -mt-1 size-9 shrink-0 rounded-lg" aria-label={`Actions for ${goal.name}`}><MoreHorizontal /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl">
            <DropdownMenuItem onSelect={onEdit}><Pencil className="mr-2 h-4 w-4" />Edit goal</DropdownMenuItem>
            <DropdownMenuItem onSelect={onArchive}>{goal.archived_at ? <><ArchiveRestore className="mr-2 h-4 w-4" />Restore</> : <><Archive className="mr-2 h-4 w-4" />Archive</>}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onSelect={onDelete}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <Money className="fin-amount text-2xl font-semibold tracking-tight" value={fromMinor(p.saved)} />
          <span className="text-xs text-muted-foreground">of <Money className="fin-amount" value={fromMinor(p.target)} /></span>
        </p>
        {!hidden && <span className="hub-tabular pb-0.5 text-xs font-semibold text-muted-foreground">{Math.round(p.pct * 100)}%</span>}
      </div>
      <div className="mt-3"><Bar pct={p.pct} tone={p.status === "done" ? "done" : p.status === "behind" ? "warn" : "ok"} label={`${goal.name} progress`} /></div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {p.status === "done" && <Pill className="bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">Goal reached</Pill>}
        {p.status === "on_track" && <Pill className="bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">On track</Pill>}
        {p.status === "behind" && <Pill className="bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200">{goal.target_date ? "Behind" : "Not growing"}</Pill>}
        {p.status === "no_data" && <Pill tone="muted">Not enough history yet</Pill>}
        {due && p.status !== "done" && <span className="text-xs text-muted-foreground">Aim: {due}</span>}
      </div>
      {p.status !== "done" && <p className="mt-2 flex-1 text-xs leading-relaxed text-muted-foreground">
        {p.status === "on_track" && p.monthlyRate !== null && <>You're adding about <Money value={fromMinor(p.monthlyRate)} /> a month{eta ? <>, which gets you there around {eta}</> : null}.</>}
        {p.status === "behind" && (
          <>
            {p.monthlyRate !== null && p.monthlyRate > 0
              ? <>You're adding about <Money value={fromMinor(p.monthlyRate)} /> a month{eta ? <>, reaching it around {eta}</> : null}.</>
              : <>The balance isn't growing at the moment.</>}
            {p.requiredPerMonth !== null && due && <> To hit {due} you need about <Money value={fromMinor(p.requiredPerMonth)} /> a month.</>}
          </>
        )}
        {p.status === "no_data" && (p.requiredPerMonth !== null && due
          ? <>To hit {due} you'd need about <Money value={fromMinor(p.requiredPerMonth)} /> a month. A pace appears after two weeks of activity.</>
          : <>A pace appears after two weeks of activity in {account}.</>)}
      </p>}

      {shared && <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">Another goal is saved in {account} too, so each counts the whole balance. Give each goal its own account for an honest picture.</p>}

      {p.status !== "done" && !goal.archived_at && (
        <Button variant="outline" size="sm" className="mt-4 self-start rounded-xl" onClick={onAdd}><ArrowLeftRight />Add money</Button>
      )}
    </li>
  );
}
