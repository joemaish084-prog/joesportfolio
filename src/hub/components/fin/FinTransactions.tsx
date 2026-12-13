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

const selectClass = `${inputClass} border border-input px-3 text-sm`;
const PAGE = 100;
type KindFilter = "all" | "income" | "expense" | "transfer" | "adjustment";

const KIND_FILTER: Record<KindFilter, TxKind[] | null> = {
  all: null, income: ["income"], expense: ["expense", "transfer_fee"], transfer: ["transfer_in", "transfer_out"], adjustment: ["adjustment"],
};

export function FinTransactions({ data, view, range, onAddTx, onTransfer, onEdit }: {
  data: FinData; view: View; range: DateRange; onAddTx: () => void; onTransfer: () => void; onEdit: (t: FinTx) => void;
}) {
  const { accounts, categories, transactions, transfers } = data;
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search transactions" value={q} onChange={e => { setQ(e.target.value); setLimit(PAGE); }} placeholder="Search description or person" className={cn(inputClass, "pl-10")} />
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {rows.length} {rows.length === 1 ? "transaction" : "transactions"} · in <Money value={fromMinor(totals.inn)} className="font-medium text-foreground" /> · out <Money value={fromMinor(totals.out)} className="font-medium text-foreground" />
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="rounded-full" onClick={exportCsv} disabled={!rows.length}><Download className="mr-2 h-4 w-4" />Export CSV</Button>
          <Button variant="outline" size="sm" className="rounded-full" onClick={onTransfer}><ArrowLeftRight className="mr-2 h-4 w-4" />Transfer</Button>
          <Button size="sm" className="rounded-full" onClick={onAddTx}><Plus className="mr-2 h-4 w-4" />Add</Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="hub-card"><EmptyState icon={Receipt} title={filtered ? "Nothing matches those filters" : "No transactions in this period"}
          description={filtered ? "Clear a filter or widen the dates." : "Add what came in and went out, or widen the dates at the top."} /></div>
      ) : (
        <ul className="hub-card divide-y divide-border/60 overflow-hidden">
          {rows.slice(0, limit).map(t => {
            const a = byAccount.get(t.account_id) as Account | undefined;
            const isTransfer = !!t.transfer_id;
            const locked = isTransfer || t.kind === "adjustment";
            const tr = t.transfer_id ? transferById.get(t.transfer_id) : undefined;
            return (
              <li key={t.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <div className="w-12 shrink-0 text-center text-[11px] uppercase leading-tight text-muted-foreground">
                  {format(parseISO(t.occurred_on), "MMM")}<span className="block text-lg font-semibold normal-case text-foreground">{format(parseISO(t.occurred_on), "d")}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{t.description}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>{a?.name ?? "Account"}</span>
                    {t.category_id && <Pill tone="muted">{catName.get(t.category_id) ?? "Other"}</Pill>}
                    {isTransfer && <Pill tone="neutral">{t.kind === "transfer_fee" ? "Transfer fee" : tr?.purpose === "owner_drawing" ? "Owner drawing" : "Transfer"}</Pill>}
                    {t.kind === "adjustment" && <Pill tone="warning">Adjustment</Pill>}
                    {t.counterparty && <span className="truncate">· {t.counterparty}</span>}
                  </p>
                </div>
                <p className={cn("hub-tabular shrink-0 text-sm font-semibold", t.amount > 0 && t.kind === "income" && "text-emerald-700 dark:text-emerald-400", isTransfer && "text-muted-foreground")}>
                  {t.amount > 0 ? "+" : ""}{a && a.currency !== "KES" ? <NativeMoney value={t.amount} currency={a.currency} cents /> : <Money value={t.amount} />}
                </p>
                {t.kind === "adjustment" ? <span className="flex h-8 w-8 items-center justify-center text-muted-foreground" title="Adjustments are permanent" aria-label="Permanent adjustment"><Lock className="h-3.5 w-3.5" /></span> : (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" aria-label={`Actions for ${t.description}`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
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
        <AlertDialogContent className="rounded-3xl">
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
