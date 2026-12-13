import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Field, FormDialog, inputClass } from "../form";
import { DatePicker } from "../pickers";
import { NativeMoney } from "./FinMoney";
import {
  ACCOUNT_KINDS, ACCOUNT_KIND_IDS, POCKETS, TRANSFER_PURPOSES, balances, todayIso,
  type Account, type AccountKind, type FinCategory, type FinTx, type Pocket, type TransferPurpose,
} from "../../lib/finCentre";
import { useFinAction } from "../../lib/finQueries";
import { fromMinor, parseMoney, parseSignedMoney, toMinor } from "../../lib/money";
import { usePrivacy } from "../../lib/privacy";

const selectClass = `${inputClass} w-full border border-input px-3 text-sm`;
const today = () => format(new Date(), "yyyy-MM-dd");

/** Amount box with the account's currency as a prefix. Raw text, so "45,000" can be typed. */
export function AmountInput({ id, value, onChange, currency = "KES", placeholder = "0" }: {
  id?: string; value: string; onChange: (v: string) => void; currency?: string; placeholder?: string;
}) {
  const { hidden } = usePrivacy();
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{currency}</span>
      <Input id={id} type={hidden ? "password" : "text"} autoComplete="off" inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} placeholder={hidden ? "" : placeholder}
        className={cn(inputClass, "hub-tabular", currency.length > 3 ? "pl-16" : "pl-12")} />
    </div>
  );
}

function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl bg-secondary p-1">
      {options.map(o => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
          className={cn("flex-1 rounded-lg px-3 py-2 text-sm transition-colors", value === o.id ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- account

export type AccountTemplate = Partial<{ name: string; kind: AccountKind; pocket: Pocket; institution: string }>;

export function AccountDialog({ open, onOpenChange, account, template, hasTransactions }: {
  open: boolean; onOpenChange: (o: boolean) => void; account?: Account | null; template?: AccountTemplate; hasTransactions?: boolean;
}) {
  const save = useFinAction();
  const [f, setF] = useState({ name: "", kind: "bank" as AccountKind, pocket: "business" as Pocket, institution: "", currency: "KES", rate: "", opening: "", date: today(), notes: "" });
  const [error, setError] = useState<string | null>(null);
  const liability = ACCOUNT_KINDS[f.kind].liability;

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (account) {
      const owed = ACCOUNT_KINDS[account.kind].liability;
      setF({
        name: account.name, kind: account.kind, pocket: account.pocket, institution: account.institution ?? "", currency: account.currency,
        rate: account.currency === "KES" ? "" : String(account.base_rate), opening: String(owed ? -account.opening_balance : account.opening_balance),
        date: account.opening_date, notes: account.notes ?? "",
      });
    } else {
      setF({ name: template?.name ?? "", kind: template?.kind ?? "bank", pocket: template?.pocket ?? "business", institution: template?.institution ?? "", currency: "KES", rate: "", opening: "", date: today(), notes: "" });
    }
  }, [open, account, template]);

  function submit() {
    setError(null);
    const name = f.name.trim();
    if (!name) return setError("Give the account a name.");
    const currency = f.currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) return setError("Currency is a three-letter code, like KES or USD.");
    let rate = 1;
    if (currency !== "KES") {
      const r = Number(f.rate);
      if (!Number.isFinite(r) || r <= 0 || r === 1) return setError(`Enter how many KES one ${currency} is worth (not 1).`);
      rate = r;
    }
    const raw = f.opening.trim() === "" ? 0 : parseSignedMoney(f.opening);
    if (raw === null) return setError(liability ? "Enter the amount owed as a number, like 15,000." : "Enter the opening balance as a number, like 12,500.50.");
    if (liability && raw < 0) return setError("Enter the amount owed as a positive number.");
    save.mutate({
      kind: "account", id: account?.id,
      values: {
        name, kind: f.kind, pocket: f.pocket, institution: f.institution.trim() || null, currency, base_rate: rate,
        opening_balance: liability ? -raw : raw, opening_date: f.date, notes: f.notes.trim() || null,
      },
    }, {
      onSuccess: () => { toast.success(account ? "Account updated" : "Account added"); onOpenChange(false); },
      onError: e => setError(e.message),
    });
  }

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={account ? "Edit account" : "Add account"}
      description="Accounts are the pots your money sits in. This only records them; it never connects to a bank." onSubmit={submit} pending={save.isPending} error={error}>
      <Field label="Name" htmlFor="fa-name"><Input id="fa-name" className={inputClass} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="e.g. Equity current account" autoFocus /></Field>
      <Field label="Whose money is it?">
        <Segmented label="Pocket" value={f.pocket} onChange={pocket => setF({ ...f, pocket })} options={(Object.keys(POCKETS) as Pocket[]).map(id => ({ id, label: POCKETS[id] }))} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="fa-kind">
          <select id="fa-kind" className={selectClass} value={f.kind} onChange={e => setF({ ...f, kind: e.target.value as AccountKind })}>
            {ACCOUNT_KIND_IDS.map(k => <option key={k} value={k}>{ACCOUNT_KINDS[k].label}</option>)}
          </select>
        </Field>
        <Field label="Institution" htmlFor="fa-inst"><Input id="fa-inst" className={inputClass} value={f.institution} onChange={e => setF({ ...f, institution: e.target.value })} placeholder="Equity, Safaricom, Sanlam…" /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Currency" htmlFor="fa-cur" hint={account ? "Fixed once an account has transactions." : undefined}>
          <Input id="fa-cur" className={cn(inputClass, "uppercase")} maxLength={3} disabled={!!hasTransactions} value={f.currency} onChange={e => setF({ ...f, currency: e.target.value })} />
        </Field>
        {f.currency.trim().toUpperCase() !== "KES" && (
          <Field label={`KES per 1 ${f.currency.toUpperCase() || "unit"}`} htmlFor="fa-rate" hint="Entered by hand. Used only to total accounts in KES.">
            <Input id="fa-rate" inputMode="decimal" className={cn(inputClass, "hub-tabular")} value={f.rate} onChange={e => setF({ ...f, rate: e.target.value })} placeholder="129.50" />
          </Field>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={liability ? "Amount owed" : "Opening balance"} htmlFor="fa-open" hint={liability ? "What you owe today. It counts against your net position." : "What was in it on the date on the right."}>
          <AmountInput id="fa-open" value={f.opening} onChange={opening => setF({ ...f, opening })} currency={f.currency.trim().toUpperCase() || "KES"} />
        </Field>
        <Field label="As at" htmlFor="fa-date"><DatePicker id="fa-date" value={f.date} onChange={d => setF({ ...f, date: d ?? today() })} clearable={false} /></Field>
      </div>
      <Field label="Notes" htmlFor="fa-notes"><Textarea id="fa-notes" rows={2} className="rounded-xl" value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></Field>
    </FormDialog>
  );
}

// ---------------------------------------------------------------- transaction

export function TransactionDialog({ open, onOpenChange, tx, accounts, categories, defaultAccountId, defaultKind }: {
  open: boolean; onOpenChange: (o: boolean) => void; tx?: FinTx | null; accounts: Account[]; categories: FinCategory[];
  defaultAccountId?: string; defaultKind?: "income" | "expense";
}) {
  const save = useFinAction();
  const usable = accounts.filter(a => !a.archived_at || a.id === tx?.account_id);
  const [f, setF] = useState({ kind: "expense" as "income" | "expense", account: "", amount: "", date: today(), category: "", description: "", counterparty: "", notes: "" });
  const [error, setError] = useState<string | null>(null);
  const account = accounts.find(a => a.id === f.account);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (tx && (tx.kind === "income" || tx.kind === "expense")) {
      setF({ kind: tx.kind, account: tx.account_id, amount: String(Math.abs(tx.amount)), date: tx.occurred_on, category: tx.category_id ?? "", description: tx.description, counterparty: tx.counterparty ?? "", notes: tx.notes ?? "" });
    } else {
      setF({ kind: defaultKind ?? "expense", account: defaultAccountId ?? usable[0]?.id ?? "", amount: "", date: today(), category: "", description: "", counterparty: "", notes: "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tx]);

  const cats = useMemo(() => categories.filter(c => c.kind === f.kind && !c.archived_at &&
    (c.pocket === "any" || !account || (c.pocket === "business") === (account.pocket === "business"))), [categories, f.kind, account]);

  function submit() {
    setError(null);
    if (!account) return setError("Choose an account.");
    const amount = parseMoney(f.amount);
    if (amount === null) return setError("Enter an amount greater than zero, with at most two decimals.");
    if (!f.description.trim()) return setError("Say what it was for.");
    if (f.date < account.opening_date) return setError(`${account.name} starts on ${format(parseISO(account.opening_date), "d MMM yyyy")}. Pick a later date.`);
    save.mutate({
      kind: "tx", id: tx?.id,
      values: {
        account_id: account.id, occurred_on: f.date, amount: f.kind === "income" ? amount : -amount, kind: f.kind,
        category_id: f.category || null, description: f.description.trim(), counterparty: f.counterparty.trim() || null, notes: f.notes.trim() || null,
      },
    }, {
      onSuccess: () => { toast.success(tx ? "Transaction updated" : "Transaction added"); onOpenChange(false); },
      onError: e => setError(e.message),
    });
  }

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={tx ? "Edit transaction" : "Add transaction"} onSubmit={submit} pending={save.isPending} error={error}
      description="Moving money between your own accounts? Use Transfer instead, so it isn't counted as income or spending.">
      <Segmented label="Type" value={f.kind} onChange={kind => setF({ ...f, kind, category: "" })} options={[{ id: "expense", label: "Money out" }, { id: "income", label: "Money in" }]} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Account" htmlFor="ft-acc">
          <select id="ft-acc" className={selectClass} value={f.account} onChange={e => setF({ ...f, account: e.target.value, category: "" })} disabled={!!tx}>
            {usable.map(a => <option key={a.id} value={a.id}>{a.name} · {POCKETS[a.pocket]}</option>)}
          </select>
        </Field>
        <Field label="Amount" htmlFor="ft-amt"><AmountInput id="ft-amt" value={f.amount} onChange={amount => setF({ ...f, amount })} currency={account?.currency ?? "KES"} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" htmlFor="ft-date"><DatePicker id="ft-date" value={f.date} onChange={d => setF({ ...f, date: d ?? today() })} clearable={false} /></Field>
        <Field label="Category" htmlFor="ft-cat">
          <select id="ft-cat" className={selectClass} value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>
            <option value="">Uncategorised</option>
            {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="What was it?" htmlFor="ft-desc"><Input id="ft-desc" className={inputClass} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} placeholder={f.kind === "income" ? "Invoice INV-2026-004" : "Lunch, hosting, airtime…"} maxLength={200} /></Field>
      <Field label={f.kind === "income" ? "From" : "Paid to"} htmlFor="ft-who"><Input id="ft-who" className={inputClass} value={f.counterparty} onChange={e => setF({ ...f, counterparty: e.target.value })} maxLength={120} /></Field>
      <Field label="Notes" htmlFor="ft-notes"><Textarea id="ft-notes" rows={2} className="rounded-xl" value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></Field>
    </FormDialog>
  );
}

// ---------------------------------------------------------------- transfer

export function TransferDialog({ open, onOpenChange, accounts, defaultFrom, defaultTo, defaultPurpose }: {
  open: boolean; onOpenChange: (o: boolean) => void; accounts: Account[];
  defaultFrom?: string; defaultTo?: string; defaultPurpose?: TransferPurpose;
}) {
  const save = useFinAction();
  const live = accounts.filter(a => !a.archived_at);
  const [f, setF] = useState({ from: "", to: "", out: "", inn: "", fee: "", date: today(), purpose: "transfer" as TransferPurpose, note: "" });
  const [error, setError] = useState<string | null>(null);
  const from = accounts.find(a => a.id === f.from);
  const to = accounts.find(a => a.id === f.to);
  const cross = !!from && !!to && from.currency !== to.currency;

  useEffect(() => {
    if (!open) return;
    setError(null);
    setF({ from: defaultFrom ?? live[0]?.id ?? "", to: defaultTo ?? "", out: "", inn: "", fee: "", date: today(), purpose: defaultPurpose ?? "transfer", note: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Suggest the right label when the pockets make it obvious.
  useEffect(() => {
    if (!from || !to) return;
    setF(cur => {
      if (from.pocket === "business" && to.pocket === "personal" && cur.purpose === "transfer") return { ...cur, purpose: "owner_drawing" };
      if (from.pocket === "personal" && to.pocket === "business" && cur.purpose === "transfer") return { ...cur, purpose: "owner_contribution" };
      if (cur.purpose === "owner_drawing" && !(from.pocket === "business" && to.pocket === "personal")) return { ...cur, purpose: "transfer" };
      if (cur.purpose === "owner_contribution" && !(from.pocket === "personal" && to.pocket === "business")) return { ...cur, purpose: "transfer" };
      return cur;
    });
  }, [from, to]);

  const purposes = (Object.keys(TRANSFER_PURPOSES) as TransferPurpose[]).filter(p =>
    p === "owner_drawing" ? from?.pocket === "business" && to?.pocket === "personal"
      : p === "owner_contribution" ? from?.pocket === "personal" && to?.pocket === "business" : true);

  function submit() {
    setError(null);
    if (!from || !to) return setError("Choose where the money leaves and where it lands.");
    if (from.id === to.id) return setError("Pick two different accounts.");
    const out = parseMoney(f.out);
    if (out === null) return setError("Enter the amount sent, greater than zero, with at most two decimals.");
    let inn: number | null = null;
    if (cross) {
      inn = parseMoney(f.inn);
      if (inn === null) return setError(`Enter how much ${to.currency} arrived in ${to.name}.`);
    }
    const fee = f.fee.trim() === "" ? 0 : parseSignedMoney(f.fee);
    if (fee === null || fee < 0) return setError("Enter the fee as zero or more, with at most two decimals.");
    if (f.date < from.opening_date || f.date < to.opening_date) return setError("That date is before one of the accounts was opened.");
    save.mutate({ kind: "transfer", values: { from: from.id, to: to.id, amountOut: out, amountIn: inn, fee, date: f.date, purpose: f.purpose, note: f.note.trim() || null } }, {
      onSuccess: () => { toast.success("Transfer recorded"); onOpenChange(false); },
      onError: e => setError(e.message),
    });
  }

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title="Transfer money" submitLabel="Record transfer" onSubmit={submit} pending={save.isPending} error={error}
      description="Moves money between your own accounts in these books. It does not send real money, and it is never counted as income or spending.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="From" htmlFor="tr-from"><select id="tr-from" className={selectClass} value={f.from} onChange={e => setF({ ...f, from: e.target.value })}>
          {live.map(a => <option key={a.id} value={a.id}>{a.name} · {POCKETS[a.pocket]}</option>)}</select></Field>
        <Field label="To" htmlFor="tr-to"><select id="tr-to" className={selectClass} value={f.to} onChange={e => setF({ ...f, to: e.target.value })}>
          <option value="">Choose account</option>
          {live.filter(a => a.id !== f.from).map(a => <option key={a.id} value={a.id}>{a.name} · {POCKETS[a.pocket]}</option>)}</select></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount sent" htmlFor="tr-out"><AmountInput id="tr-out" value={f.out} onChange={out => setF({ ...f, out })} currency={from?.currency ?? "KES"} /></Field>
        {cross
          ? <Field label="Amount received" htmlFor="tr-in" hint="Use the actual amount that landed."><AmountInput id="tr-in" value={f.inn} onChange={inn => setF({ ...f, inn })} currency={to!.currency} /></Field>
          : <Field label="Fee" htmlFor="tr-fee" hint="Charged on the sending account. Counted as a cost."><AmountInput id="tr-fee" value={f.fee} onChange={fee => setF({ ...f, fee })} currency={from?.currency ?? "KES"} /></Field>}
      </div>
      {cross && <Field label="Fee" htmlFor="tr-fee2" hint="Charged on the sending account. Counted as a cost."><AmountInput id="tr-fee2" value={f.fee} onChange={fee => setF({ ...f, fee })} currency={from!.currency} /></Field>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" htmlFor="tr-date"><DatePicker id="tr-date" value={f.date} onChange={d => setF({ ...f, date: d ?? today() })} clearable={false} /></Field>
        <Field label="Purpose" htmlFor="tr-purpose"><select id="tr-purpose" className={selectClass} value={f.purpose} onChange={e => setF({ ...f, purpose: e.target.value as TransferPurpose })}>
          {purposes.map(p => <option key={p} value={p}>{TRANSFER_PURPOSES[p]}</option>)}</select></Field>
      </div>
      {f.purpose === "owner_drawing" && <p className="flex gap-2 rounded-xl bg-tint/60 px-3 py-2 text-xs text-on-tint"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />An owner drawing takes profit out of the business into your personal account. It is not a business expense.</p>}
      <Field label="Note" htmlFor="tr-note"><Input id="tr-note" className={inputClass} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} maxLength={200} /></Field>
    </FormDialog>
  );
}

// ---------------------------------------------------------------- reconcile

export function ReconcileDialog({ open, onOpenChange, account, transactions }: {
  open: boolean; onOpenChange: (o: boolean) => void; account: Account | null; transactions: FinTx[];
}) {
  const save = useFinAction();
  const [f, setF] = useState({ date: todayIso(), statement: "", post: false, note: "" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (open) { setError(null); setF({ date: todayIso(), statement: "", post: false, note: "" }); } }, [open, account?.id]);

  const book = useMemo(() => account ? fromMinor(balances([account], transactions.filter(t => t.account_id === account.id), f.date).get(account.id) ?? 0) : 0, [account, transactions, f.date]);
  const statement = parseSignedMoney(f.statement);
  const diff = statement === null ? null : fromMinor(toMinor(statement) - toMinor(book));
  if (!account) return null;
  const cur = account.currency;

  function submit() {
    setError(null);
    if (statement === null) return setError("Enter the closing balance shown on your statement or app.");
    if (f.date < account!.opening_date) return setError("That date is before the account was opened.");
    save.mutate({ kind: "reconcile", account: account!.id, asOf: f.date, statement, post: f.post && diff !== 0, note: f.note.trim() || null }, {
      onSuccess: () => { toast.success(diff === 0 ? "Matches your statement" : f.post ? "Adjustment recorded" : "Difference logged"); onOpenChange(false); },
      onError: e => setError(e.message),
    });
  }

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={`Reconcile ${account.name}`} submitLabel="Save check" onSubmit={submit} pending={save.isPending} error={error}
      description="Compare these books with the real balance on your statement or app. Nothing changes unless you choose to post an adjustment.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Balance on" htmlFor="rc-date"><DatePicker id="rc-date" value={f.date} onChange={d => setF({ ...f, date: d ?? todayIso() })} clearable={false} /></Field>
        <Field label="Statement balance" htmlFor="rc-bal"><AmountInput id="rc-bal" value={f.statement} onChange={statement => setF({ ...f, statement })} currency={cur} /></Field>
      </div>
      <dl className="fin-contrast grid grid-cols-2 gap-3 rounded-2xl bg-secondary/60 p-4 text-sm">
        <div><dt className="text-xs text-muted-foreground">Your books say</dt><dd className="mt-1 font-medium"><NativeMoney className="fin-amount" value={book} currency={cur} cents /></dd></div>
        <div><dt className="text-xs text-muted-foreground">Difference</dt>
          <dd className={cn("mt-1 font-medium", diff !== null && diff !== 0 && "text-warning")}>{diff === null ? "—" : diff === 0 ? "Matches" : <NativeMoney className="fin-amount" value={diff} currency={cur} cents />}</dd></div>
      </dl>
      {diff !== null && diff !== 0 && (
        <label className="flex items-start gap-3 rounded-xl border border-border p-3 text-sm">
          <input type="checkbox" className="mt-1" checked={f.post} onChange={e => setF({ ...f, post: e.target.checked })} />
          <span>Post an adjustment of <NativeMoney className="fin-amount font-semibold" value={diff} currency={cur} cents /> so the books match.
            <span className="mt-0.5 block text-xs text-muted-foreground">Look for a missing transaction first. Adjustments are permanent and appear in the audit history.</span></span>
        </label>
      )}
      <Field label="Note" htmlFor="rc-note"><Input id="rc-note" className={inputClass} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} placeholder="e.g. bank charge not yet logged" maxLength={120} /></Field>
    </FormDialog>
  );
}
