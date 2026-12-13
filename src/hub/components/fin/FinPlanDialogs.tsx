import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Field, FormDialog, inputClass } from "../form";
import { DatePicker } from "../pickers";
import { AmountInput } from "./FinDialogs";
import { ACCOUNT_KINDS, type Account, type FinCategory } from "../../lib/finCentre";
import { GOAL_KINDS, type Budget, type Goal, type GoalKind } from "../../lib/finPlan";
import { useFinPlanAction } from "../../lib/finQueries";
import { formatMoney, fromMinor, parseMoney } from "../../lib/money";
import { usePrivacy } from "../../lib/privacy";

const selectClass = `${inputClass} w-full border border-input px-3 text-sm`;

/** Round a suggestion up to a tidy figure so a budget reads like a decision, not a calculation. */
const tidy = (cents: number) => {
  const major = fromMinor(cents);
  const step = major >= 10000 ? 1000 : major >= 1000 ? 500 : 100;
  return Math.ceil(major / step) * step;
};

// ---------------------------------------------------------------- budget

export function BudgetDialog({ open, onOpenChange, budget, categories, budgetedIds, averages, defaultCategoryId }: {
  open: boolean; onOpenChange: (o: boolean) => void; budget?: Budget | null;
  categories: FinCategory[]; budgetedIds: Set<string>;
  /** Average monthly spend per category in KES cents, from the last three full months. */
  averages: Map<string, number>; defaultCategoryId?: string;
}) {
  const save = useFinPlanAction();
  const { hidden } = usePrivacy();
  const options = categories.filter(c => c.kind === "expense" && !c.archived_at && (!budgetedIds.has(c.id) || c.id === budget?.category_id));
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const first = budget?.category_id ?? defaultCategoryId ?? options[0]?.id ?? "";
    setCategory(first);
    setAmount(budget ? String(budget.monthly_amount) : averages.get(first) ? String(tidy(averages.get(first)!)) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const average = averages.get(category);

  function pick(id: string) {
    setCategory(id);
    // Pre-fill from history, but never overwrite a figure the person typed themselves.
    const prev = averages.get(category);
    if (!amount.trim() || (prev && amount === String(tidy(prev)))) setAmount(averages.get(id) ? String(tidy(averages.get(id)!)) : "");
  }

  function submit() {
    setError(null);
    if (!category) return setError("Choose a category to budget.");
    const value = parseMoney(amount);
    if (value === null) return setError("Enter a monthly limit above zero, like 15,000.");
    save.mutate({ kind: "budget", id: budget?.id, categoryId: category, amount: value }, {
      onSuccess: () => { toast.success(budget ? "Budget updated" : "Budget set"); onOpenChange(false); },
      onError: e => setError(e.message),
    });
  }

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={budget ? "Edit budget" : "Set a budget"}
      description="A monthly limit for one spending category. It resets on the 1st and counts what you record in Transactions." onSubmit={submit} pending={save.isPending} error={error}>
      <Field label="Category" htmlFor="fb-cat" hint={!options.length ? "Every spending category already has a budget." : undefined}>
        <select id="fb-cat" className={selectClass} value={category} disabled={!!budget} onChange={e => pick(e.target.value)}>
          {options.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Monthly limit" htmlFor="fb-amt"
        hint={average ? (hidden ? "Based on your last three months of spending." : `You've averaged ${formatMoney(fromMinor(average), "KES")} a month here over the last three months.`) : "No spending history in this category yet."}>
        <AmountInput id="fb-amt" value={amount} onChange={setAmount} placeholder="15,000" />
      </Field>
    </FormDialog>
  );
}

// ---------------------------------------------------------------- goal

export type GoalTemplate = Partial<{ name: string; kind: GoalKind; target: number }>;

export function GoalDialog({ open, onOpenChange, goal, template, accounts, defaultAccountId }: {
  open: boolean; onOpenChange: (o: boolean) => void; goal?: Goal | null; template?: GoalTemplate;
  accounts: Account[]; defaultAccountId?: string;
}) {
  const save = useFinPlanAction();
  // A goal needs somewhere real to save into: an active asset account, never a card or loan.
  const usable = accounts.filter(a => !ACCOUNT_KINDS[a.kind].liability && (!a.archived_at || a.id === goal?.account_id));
  const [f, setF] = useState({ name: "", kind: "savings" as GoalKind, account: "", target: "", date: null as string | null });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (goal) setF({ name: goal.name, kind: goal.kind, account: goal.account_id, target: String(goal.target_amount), date: goal.target_date });
    else setF({
      name: template?.name ?? "", kind: template?.kind ?? "savings", account: defaultAccountId ?? usable.find(a => a.kind === "savings" || a.kind === "money_market")?.id ?? usable[0]?.id ?? "",
      target: template?.target ? String(template.target) : "", date: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function submit() {
    setError(null);
    const name = f.name.trim();
    if (!name) return setError("Give the goal a name.");
    if (!f.account) return setError("Choose the account this money is saved in.");
    const target = parseMoney(f.target);
    if (target === null) return setError("Enter a target above zero, like 300,000.");
    save.mutate({ kind: "goal", id: goal?.id, values: { name, kind: f.kind, target_amount: target, account_id: f.account, target_date: f.date } }, {
      onSuccess: () => { toast.success(goal ? "Goal updated" : "Goal added"); onOpenChange(false); },
      onError: e => setError(e.message),
    });
  }

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={goal ? "Edit goal" : "Add a goal"}
      description="Progress is the real balance of the account you pick, so moving money into it with a transfer is what fills the goal." onSubmit={submit} pending={save.isPending} error={error}>
      <Field label="Name" htmlFor="fg-name"><Input id="fg-name" className={inputClass} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="e.g. Emergency fund" autoFocus /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="fg-kind">
          <select id="fg-kind" className={selectClass} value={f.kind} onChange={e => setF({ ...f, kind: e.target.value as GoalKind })}>
            {(Object.keys(GOAL_KINDS) as GoalKind[]).map(k => <option key={k} value={k}>{GOAL_KINDS[k]}</option>)}
          </select>
        </Field>
        <Field label="Saved in" htmlFor="fg-acc" hint={!usable.length ? "Add a savings or investment account first." : undefined}>
          <select id="fg-acc" className={selectClass} value={f.account} onChange={e => setF({ ...f, account: e.target.value })}>
            {usable.map(a => <option key={a.id} value={a.id}>{a.name}{a.archived_at ? " (archived)" : ""}</option>)}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Target" htmlFor="fg-target" hint="In KES. Other currencies are converted at the account's rate.">
          <AmountInput id="fg-target" value={f.target} onChange={target => setF({ ...f, target })} placeholder="300,000" />
        </Field>
        <Field label="Reach it by (optional)" htmlFor="fg-date" hint="Leave empty to see when your current pace gets you there.">
          <DatePicker id="fg-date" value={f.date} onChange={date => setF({ ...f, date })} placeholder="No deadline" />
        </Field>
      </div>
    </FormDialog>
  );
}
