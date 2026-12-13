import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { ArrowLeftRight, Download, Lock, MoreHorizontal, Pencil, Plus, Receipt, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Money } from "../privacy";
import { NativeMoney } from "./FinMoney";
import { EmptyState, Pill } from "../ui";
import { inputClass } from "../form";
import { downloadCsv, toCsv } from "../../lib/csv";
import { POCKETS, filterTransactions, toBase, type Account, type DateRange, type FinTx, type TxKind, type View } from "../../lib/finCentre";
import { useFinAction, type FinData } from "../../lib/finQueries";
import { fromMinor, toMinor } from "../../lib/money";
import { usePrivacy } from "../../lib/privacy";

const selectClass = `${inputClass} min-w-0 border border-input bg-card px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`;
const PAGE = 100;
type KindFilter = "all" | "income" | "expense" | "transfer" | "adjustment";

const KIND_FILTER: Record<KindFilter, TxKind[] | null> = {
  all: null, income: ["income"], expense: ["expense", "transfer_fee"], transfer: ["transfer_in", "transfer_out"], adjustment: ["adjustment"],
};

export function FinTransactions({ data, view, range, onAddTx, onTransfer, onEdit }: {
  data: FinData; view: View; range: DateRange; onAddTx: () => void; onTransfer: () => void; onEdit: (t: FinTx) => void;
}) {
  const { accounts, categories, transactions, transfers } = data;
  const { hidden } = usePrivacy();
  const action = useFinAction();
  const [q, setQ] = useState("");
  const [account, setAccount] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [confirm, setConfirm] = useState<{ tx: FinTx } | null>(null);

  const byAccount = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);
  const catName = useMemo(() => new Map(categories.map(c => [c.id, c.name])), [categories]);
  const rows = useMemo(() => {
    const kinds = KIND_FILTER[kind];
    return filterTransactions(accounts, transactions, { view, range, accountId: account || undefined, categoryId: category || undefined, q })
      .filter(t => !kinds || kinds.includes(t.kind))
      .sort((a, b) => b.occurred_on.localeCompare(a.occurred_on) || b.id.localeCompare(a.id));
  }, [accounts, transactions, view, range, account, category, q, kind]);

  const totals = useMemo(() => {
    let inn = 0, out = 0;
    for (const t of rows) {
      const a = byAccount.get(t.account_id);
      if (!a) continue;
      const base = toBase(toMinor(t.amount), a);
      if (t.kind === "income") inn += base; else if (t.kind === "expense" || t.kind === "transfer_fee") out += -base;
    }
    return { inn, out };
  }, [rows, byAccount]);

  const transferById = useMemo(() => new Map(transfers.map(t => [t.id, t])), [transfers]);

  function remove(t: FinTx) {
    const done = { onSuccess: () => toast.success("Deleted"), onError: (e: Error) => toast.error(e.message) };
    if (t.transfer_id) action.mutate({ kind: "delete-transfer", id: t.transfer_id }, done);
    else action.mutate({ kind: "delete-tx", id: t.id }, done);
    setConfirm(null);
  }

  function exportCsv() {
    const csv = toCsv(rows, [
      { header: "Date", value: t => t.occurred_on },
      { header: "Account", value: t => byAccount.get(t.account_id)?.name },
      { header: "Pocket", value: t => { const a = byAccount.get(t.account_id); return a ? POCKETS[a.pocket] : ""; } },
      { header: "Type", value: t => t.kind },
      { header: "Category", value: t => (t.category_id ? catName.get(t.category_id) : "") },
      { header: "Description", value: t => t.description },
      { header: "Counterparty", value: t => t.counterparty },
      { header: "Amount", value: t => t.amount.toFixed(2) },
      { header: "Currency", value: t => byAccount.get(t.account_id)?.currency },
    ]);
    downloadCsv(`transactions-${range.from}-to-${range.to}.csv`, csv);
  }

  const filtered = q || account || category || kind !== "all";
  const clearFilters = () => {
    setQ("");
    setAccount("");
    setKind("all");
    setCategory("");
    setLimit(PAGE);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Activity</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onTransfer}><ArrowLeftRight />Transfer</Button>
          <Button size="sm" className="fin-primary rounded-xl" onClick={onAddTx}><Plus />Add transaction</Button>
        </div>
      </div>
      <div className="hub-card !shadow-none p-3 sm:px-4">
        <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
          <div className="relative min-w-0">
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search transactions" value={q} onChange={e => { setQ(e.target.value); setLimit(PAGE); }} placeholder="Search ledger" className={cn(inputClass, "pl-10")} />
          </div>
          <select aria-label="Type" className={selectClass} value={kind} onChange={e => { setKind(e.target.value as KindFilter); setLimit(PAGE); }}>
            <option value="all">All types</option><option value="income">Money in</option><option value="expense">Money out</option>
            <option value="transfer">Transfers</option><option value="adjustment">Adjustments</option>
          </select>
          <select aria-label="Account" className={selectClass} value={account} onChange={e => { setAccount(e.target.value); setLimit(PAGE); }}>
            <option value="">All accounts</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select aria-label="Category" className={selectClass} value={category} onChange={e => { setCategory(e.target.value); setLimit(PAGE); }}>
            <option value="">All categories</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        {filtered && <Button variant="ghost" size="sm" className="mt-2 rounded-lg" onClick={clearFilters}>Clear filters</Button>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1 py-1 text-xs text-muted-foreground" aria-live="polite">
          <span className="font-semibold text-foreground">{rows.length} {rows.length === 1 ? "transaction" : "transactions"}</span>
          <span>In <Money value={fromMinor(totals.inn)} className="fin-amount font-medium text-foreground" /></span>
          <span>Out <Money value={fromMinor(totals.out)} className="fin-amount font-medium text-foreground" /></span>
        </div>
        <Button variant="ghost" size="sm" className="rounded-lg" onClick={exportCsv} disabled={!rows.length}><Download />Export CSV</Button>
      </div>

      {rows.length === 0 ? (
        <div className="hub-card"><EmptyState icon={Receipt} title={filtered ? "Nothing matches those filters" : "No transactions in this period"}
          description={filtered ? "Clear a filter or widen the dates." : "Add what came in and went out, or widen the dates at the top."} /></div>
      ) : (
        <ul className="hub-card divide-y divide-border/65 !shadow-none">
          {rows.slice(0, limit).map(t => {
            const a = byAccount.get(t.account_id) as Account | undefined;
            const isTransfer = !!t.transfer_id;
            const locked = isTransfer || t.kind === "adjustment";
            const tr = t.transfer_id ? transferById.get(t.transfer_id) : undefined;
            return (
              <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)_2.25rem] items-start gap-x-2 px-3 py-3 sm:grid-cols-[4rem_minmax(0,1fr)_auto_2.5rem] sm:items-center sm:gap-x-4 sm:px-4">
                <time dateTime={t.occurred_on} className="hub-tabular hidden text-xs font-medium text-muted-foreground sm:block">{format(parseISO(t.occurred_on), "d MMM")}</time>
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{t.description}</p>
                  <p className="mt-1 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
                    <time dateTime={t.occurred_on} className="hub-tabular sm:hidden">{format(parseISO(t.occurred_on), "d MMM")} · </time>
                    {a?.name ?? "Account"}
                    {t.category_id && <> · {catName.get(t.category_id) ?? "Other"}</>}
                    {t.counterparty && <> · {t.counterparty}</>}
                  </p>
                  {(isTransfer || t.kind === "adjustment") && <div className="mt-1.5 flex flex-wrap gap-1">
                    {isTransfer && <Pill className="gap-1 bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200"><ArrowLeftRight className="size-3" aria-hidden />
                      {t.kind === "transfer_fee" ? "Transfer fee" : tr?.purpose === "owner_drawing" ? "Owner drawing" : "Transfer"}
                    </Pill>}
                    {t.kind === "adjustment" && <Pill className="gap-1 bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-200"><Lock className="size-3" aria-hidden />Adjustment<span className="sr-only"> (permanent)</span></Pill>}
                  </div>}
                </div>
                <p className={cn("hub-tabular max-w-[44vw] pt-0.5 text-right text-sm font-semibold sm:max-w-none sm:pt-0", t.amount > 0 && t.kind === "income" && "text-emerald-800 dark:text-emerald-300", isTransfer && "text-muted-foreground")}>
                  {!hidden && t.amount > 0 ? "+" : ""}{a && a.currency !== "KES" ? <NativeMoney className="fin-amount" value={t.amount} currency={a.currency} cents /> : <Money className="fin-amount" value={t.amount} />}
                </p>
                {t.kind !== "adjustment" && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="-my-1 size-9 justify-self-end rounded-lg" aria-label={`Actions for ${t.description}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-xl">
                      {!locked && <DropdownMenuItem onSelect={() => onEdit(t)}><Pencil className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>}
                      <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirm({ tx: t })}>
                        <Trash2 className="mr-2 h-4 w-4" />{isTransfer ? "Delete whole transfer" : "Delete"}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > limit && <div className="text-center"><Button variant="ghost" className="rounded-full" onClick={() => setLimit(l => l + PAGE)}>Show {Math.min(PAGE, rows.length - limit)} more</Button></div>}

      <AlertDialog open={!!confirm} onOpenChange={o => !o && setConfirm(null)}>
        <AlertDialogContent className="fin-contrast rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.tx.transfer_id ? "Delete this whole transfer?" : "Delete this transaction?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.tx.transfer_id
                ? "Both sides and any fee are removed, and both account balances go back to what they were. The change is kept in the audit history."
                : `"${confirm?.tx.description}" is removed and the account balance changes. The change is kept in the audit history.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Keep it</AlertDialogCancel>
            <AlertDialogAction className="rounded-full" onClick={() => confirm && remove(confirm.tx)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
