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
import { Money } from "../privacy";
import { EmptyState, Pill } from "../ui";
import { VIEW_LABEL, type View } from "../../lib/finCentre";
import {
  GOAL_KINDS, averageMonthlySpend, budgetProgress, categoryAverages, goalProgress,
  type Budget, type BudgetRow, type Goal, type GoalKind, type GoalProgress,
} from "../../lib/finPlan";
import { useFinPlanAction, type FinData, type FinPlanData } from "../../lib/finQueries";
import { fromMinor } from "../../lib/money";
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
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)} className="h-2.5 overflow-hidden rounded-full bg-secondary">
      <div className={cn("h-full rounded-full transition-[width] duration-500",
        tone === "over" ? "bg-warning" : tone === "warn" ? "bg-amber-500" : tone === "done" ? "bg-emerald-600 dark:bg-emerald-500" : "bg-primary")}
        style={{ width: `${width}%` }} />
    </div>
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
    <div className="space-y-6">
      {/* ------------------------------------------------------------ budgets */}
      <section className="hub-card p-5 sm:p-6" aria-labelledby="fp-budgets">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="fp-budgets" className="font-semibold">Budgets</h2>
            <p className="mt-1 text-xs text-muted-foreground">Monthly limits on what you spend. Counts {VIEW_LABEL[view].toLowerCase()} spending; transfers never count.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-full bg-secondary p-0.5">
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" aria-label="Previous month" onClick={() => setMonth(format(addMonths(monthDate, -1), "yyyy-MM"))}><ChevronLeft className="h-4 w-4" /></Button>
              <span className="min-w-28 text-center text-sm font-medium">{format(monthDate, "MMMM yyyy")}</span>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" aria-label="Next month" disabled={month >= thisMonth} onClick={() => setMonth(format(addMonths(monthDate, 1), "yyyy-MM"))}><ChevronRight className="h-4 w-4" /></Button>
            </div>
            <Button className="rounded-full" onClick={() => setBudgetDialog({})}><Plus className="mr-1.5 h-4 w-4" />Set a budget</Button>
          </div>
        </div>

        {!progress.rows.length ? (
          <div className="mt-5">
            <EmptyState icon={Target} title="No budgets yet"
              description="Pick the categories that eat your money, like food, transport and entertainment, and give each a monthly limit. You'll see how much is left as the month goes."
              action={<div className="flex flex-wrap justify-center gap-2">
                <Button className="rounded-full" onClick={() => setBudgetDialog({})}><Plus className="mr-1.5 h-4 w-4" />Set a budget</Button>
                {suggestions.length > 0 && <Button variant="secondary" className="rounded-full" onClick={applySuggestions} disabled={action.isPending}>Start from my top {suggestions.length} categories</Button>}
              </div>} />
          </div>
        ) : (
          <>
            <div className="mt-5 rounded-2xl bg-secondary/60 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm text-muted-foreground">Spent so far</p>
                <p className="hub-tabular text-lg font-semibold"><Money value={fromMinor(progress.totalSpent)} /><span className="text-sm font-normal text-muted-foreground"> of <Money value={fromMinor(progress.totalLimit)} /></span></p>
              </div>
              <div className="mt-2.5"><Bar pct={totalPct} tone={totalPct > 1 ? "over" : "ok"} label="All budgets combined" /></div>
              <p className="mt-2.5 text-xs text-muted-foreground">
                {over > 0 ? <span className="font-medium text-warning">{over} over budget. </span> : null}
                {warn > 0 ? <span className="font-medium text-amber-600 dark:text-amber-400">{warn} on pace to go over. </span> : null}
                {over === 0 && warn === 0 ? "Everything is within its limit. " : null}
                {progress.unbudgeted > 0 ? <>Spending outside any budget: <Money value={fromMinor(progress.unbudgeted)} />.</> : null}
              </p>
            </div>

            <ul className="mt-5 space-y-5">
              {progress.rows.map(r => {
                const budget = plan.budgets.find(b => b.id === r.budgetId)!;
                const closed = month < thisMonth;
                return (
                  <li key={r.budgetId}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          <span className="truncate">{r.name}</span>
                          {r.status === "over" && <Pill tone="warning"><span>Over by <Money value={fromMinor(-r.remaining)} /></span></Pill>}
                          {r.status === "warn" && <span className="inline-flex items-center whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">On pace to go over</span>}
                        </p>
                        <p className="hub-tabular mt-0.5 text-sm text-muted-foreground"><Money value={fromMinor(r.spent)} /> of <Money value={fromMinor(r.limit)} /></p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="-mr-2 h-8 w-8 shrink-0 rounded-lg" aria-label={`Actions for ${r.name} budget`}><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl">
                          <DropdownMenuItem onSelect={() => setBudgetDialog({ budget })}><Pencil className="mr-2 h-4 w-4" />Change limit</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive" onSelect={() => removeBudget(r)}><Trash2 className="mr-2 h-4 w-4" />Remove budget</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="mt-2"><Bar pct={r.pct} tone={r.status} label={`${r.name} budget used`} /></div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {r.status === "over" ? "Limit passed." : <><Money value={fromMinor(r.remaining)} /> left</>}
                      {!closed && r.status === "warn" && <> · at this pace you'll spend about <Money value={fromMinor(r.projected)} /> by month end</>}
                    </p>
                  </li>
                );
              })}
            </ul>
            {suggestions.length > 0 && (
              <p className="mt-5 text-xs text-muted-foreground">
                You also spend in {suggestions.length} {suggestions.length === 1 ? "category" : "categories"} with no budget.{" "}
                <button type="button" className="font-medium text-foreground underline underline-offset-2" onClick={() => setBudgetDialog({})}>Add another</button>
              </p>
            )}
          </>
        )}
      </section>

      {/* ------------------------------------------------------------ goals */}
      <section className="hub-card p-5 sm:p-6" aria-labelledby="fp-goals">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="fp-goals" className="font-semibold">Savings and investment goals</h2>
            <p className="mt-1 text-xs text-muted-foreground">Each goal follows the real balance of one account. Move money in with a transfer and it fills.</p>
          </div>
          <Button className="rounded-full" onClick={() => setGoalDialog({})}><Plus className="mr-1.5 h-4 w-4" />Add a goal</Button>
        </div>

        {needsEmergency && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 p-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tint text-on-tint"><ShieldCheck className="h-4 w-4" /></span>
              <p className="text-sm">
                <span className="font-medium">Start with an emergency fund.</span>{" "}
                <span className="text-muted-foreground">You spend about <Money value={fromMinor(avgSpend)} /> a month. Three months of that is <Money value={tidy(avgSpend * 3)} />, six months is <Money value={tidy(avgSpend * 6)} />.</span>
              </p>
            </div>
            <Button variant="secondary" className="rounded-full" onClick={() => setGoalDialog({ template: { name: "Emergency fund", kind: "emergency", target: tidy(avgSpend * 3) } })}>Create it</Button>
          </div>
        )}

        {!liveGoals.length && !needsEmergency ? (
          <div className="mt-5"><EmptyState icon={PiggyBank} title="No goals yet" description="Name something you're saving for, pick the account it lives in, and set a target."
            action={<Button className="rounded-full" onClick={() => setGoalDialog({})}><Plus className="mr-1.5 h-4 w-4" />Add a goal</Button>} /></div>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {liveGoals.map(({ goal, p }) => <GoalCard key={goal.id} goal={goal} p={p} account={names.get(goal.account_id) ?? "Account"} shared={sharedAccounts.has(goal.account_id)}
              onAdd={() => onAddToGoal(goal)} onEdit={() => setGoalDialog({ goal })} onArchive={() => toggleArchive(goal)} onDelete={() => removeGoal(goal)} />)}
          </ul>
        )}

        {archivedGoals.length > 0 && (
          <div className="mt-5">
            <button type="button" className="text-xs font-medium text-muted-foreground underline underline-offset-2" onClick={() => setShowArchived(s => !s)}>
              {showArchived ? "Hide" : "Show"} {archivedGoals.length} archived
            </button>
            {showArchived && (
              <ul className="mt-3 grid gap-4 opacity-70 sm:grid-cols-2">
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
  const Icon = GOAL_ICON[goal.kind];
  const eta = p.etaDate ? format(parseISO(p.etaDate), "MMM yyyy") : null;
  const due = goal.target_date ? format(parseISO(goal.target_date), "d MMM yyyy") : null;
  return (
    <li className="rounded-2xl border border-border/70 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tint text-on-tint"><Icon className="h-4 w-4" /></span>
          <div className="min-w-0">
            <p className="truncate font-medium">{goal.name}</p>
            <p className="truncate text-xs text-muted-foreground">{GOAL_KINDS[goal.kind]} · in {account}</p>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="-mr-2 -mt-1 h-8 w-8 shrink-0 rounded-lg" aria-label={`Actions for ${goal.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl">
            <DropdownMenuItem onSelect={onEdit}><Pencil className="mr-2 h-4 w-4" />Edit goal</DropdownMenuItem>
            <DropdownMenuItem onSelect={onArchive}>{goal.archived_at ? <><ArchiveRestore className="mr-2 h-4 w-4" />Restore</> : <><Archive className="mr-2 h-4 w-4" />Archive</>}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onSelect={onDelete}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <p className="hub-tabular mt-4 flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-xl font-bold tracking-tight"><Money value={fromMinor(p.saved)} /></span>
        <span className="text-sm text-muted-foreground">of <Money value={fromMinor(p.target)} /> · {Math.round(p.pct * 100)}%</span>
      </p>
      <div className="mt-2.5"><Bar pct={p.pct} tone={p.status === "done" ? "done" : p.status === "behind" ? "warn" : "ok"} label={`${goal.name} progress`} /></div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {p.status === "done" && <Pill tone="accent">Goal reached</Pill>}
        {p.status === "on_track" && <Pill tone="accent">On track</Pill>}
        {p.status === "behind" && <Pill tone="warning">{goal.target_date ? "Behind" : "Not growing"}</Pill>}
        {p.status === "no_data" && <Pill tone="muted">Not enough history yet</Pill>}
        {due && p.status !== "done" && <span className="text-xs text-muted-foreground">Aim: {due}</span>}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {p.status === "done" && <>You've saved <Money value={fromMinor(p.saved)} />.</>}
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
      </p>

      {shared && <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">Another goal is saved in {account} too, so each counts the whole balance. Give each goal its own account for an honest picture.</p>}

      {p.status !== "done" && !goal.archived_at && (
        <Button variant="secondary" size="sm" className="mt-4 rounded-full" onClick={onAdd}><ArrowLeftRight className="mr-1.5 h-3.5 w-3.5" />Add money</Button>
      )}
    </li>
  );
}
