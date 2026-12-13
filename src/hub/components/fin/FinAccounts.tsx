import { Suspense, lazy, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import {
  ArchiveRestore, ArrowLeftRight, Banknote, Briefcase, CreditCard, Landmark, LineChart, MoreHorizontal, Pencil, PiggyBank,
  Plus, Scale, Smartphone, Users, Wallet, Archive, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Money } from "../privacy";
import { NativeMoney } from "./FinMoney";
import { EmptyState, Pill, SkeletonBlock } from "../ui";
import {
  ACCOUNT_KINDS, POCKETS, balanceHistory, balances, toBase, todayIso, type Account, type AccountKind, type FinTx,
} from "../../lib/finCentre";
import { useFinAction, useReconciliations, type FinData } from "../../lib/finQueries";
import { formatMoney, fromMinor } from "../../lib/money";

const BalanceChart = lazy(() => import("./FinCharts").then(m => ({ default: m.BalanceChart })));

const KIND_ICON: Record<AccountKind, LucideIcon> = {
  bank: Landmark, mpesa: Smartphone, cash: Banknote, savings: PiggyBank, money_market: LineChart,
  sacco: Users, investment: LineChart, credit_card: CreditCard, loan: Scale,
};

export function FinAccounts({ data, onAdd, onEdit, onReconcile, onTransfer, onAddTx }: {
  data: FinData; onAdd: () => void; onEdit: (a: Account) => void; onReconcile: (a: Account) => void;
  onTransfer: (from: Account) => void; onAddTx: (a: Account) => void;
}) {
  const { accounts, transactions } = data;
  const bal = useMemo(() => balances(accounts, transactions), [accounts, transactions]);
  const last = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of transactions) if (!m.has(t.account_id) || t.occurred_on > m.get(t.account_id)!) m.set(t.account_id, t.occurred_on);
    return m;
  }, [transactions]);
  const [open, setOpen] = useState<Account | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const action = useFinAction();

  const live = accounts.filter(a => !a.archived_at);
  const archived = accounts.filter(a => a.archived_at);
  const groups = [
    { id: "business", title: "Business", icon: Briefcase, items: live.filter(a => a.pocket === "business") },
    { id: "personal", title: "Personal", icon: Wallet, items: live.filter(a => a.pocket === "personal") },
    { id: "joint", title: "Joint", icon: Users, items: live.filter(a => a.pocket === "joint") },
  ].filter(g => g.items.length);

  function archive(a: Account, archivedFlag: boolean) {
    const b = fromMinor(bal.get(a.id) ?? 0);
    if (archivedFlag && b !== 0 && !window.confirm(`${a.name} still holds ${formatMoney(b, a.currency)}. Archive it anyway? It stays in your history, but stops counting towards your totals.`)) return;
    action.mutate({ kind: "archive", id: a.id, archived: archivedFlag }, {
      onSuccess: () => toast.success(archivedFlag ? "Account archived" : "Account restored"),
      onError: e => toast.error(e.message),
    });
  }

  if (!live.length && !archived.length) {
    return <EmptyState icon={Wallet} title="No accounts yet" description="Add your bank, M-Pesa, savings and investments so every shilling has a home."
      action={<Button className="rounded-full" onClick={onAdd}><Plus className="mr-2 h-4 w-4" />Add account</Button>} />;
  }

  const card = (a: Account) => {
    const Icon = KIND_ICON[a.kind];
    const k = ACCOUNT_KINDS[a.kind];
    const native = fromMinor(bal.get(a.id) ?? 0);
    const kesValue = fromMinor(toBase(bal.get(a.id) ?? 0, a));
    return (
      <li key={a.id} className={cn("hub-card hub-card-interactive relative", a.archived_at && "opacity-70")}>
        <button type="button" onClick={() => setOpen(a)} className="block w-full rounded-[inherit] p-4 text-left sm:p-5" aria-label={`Open ${a.name}`}>
          <div className="flex items-start justify-between gap-3 pr-8">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tint text-on-tint"><Icon className="h-4 w-4" /></span>
            <Pill tone="outline">{POCKETS[a.pocket]}</Pill>
          </div>
          <p className="mt-3 truncate font-medium">{a.name}</p>
          <p className="truncate text-xs text-muted-foreground">{[a.institution, k.label].filter(Boolean).join(" · ")}</p>
          <p className={cn("hub-tabular mt-3 text-xl font-bold tracking-tight", native < 0 && !k.liability && "text-warning")}>
            {k.liability ? <><span className="mr-1.5 text-xs font-medium text-muted-foreground">Owed</span><NativeMoney value={-native} currency={a.currency} /></> : <NativeMoney value={native} currency={a.currency} />}
          </p>
          {a.currency !== "KES" && <p className="mt-0.5 text-xs text-muted-foreground">{a.currency} · ≈ <Money value={kesValue} /></p>}
          <p className="mt-2 text-[11px] text-muted-foreground">{last.get(a.id) ? `Last activity ${format(parseISO(last.get(a.id)!), "d MMM")}` : "No activity yet"}</p>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="absolute right-2 top-2 h-8 w-8 rounded-lg" aria-label={`Actions for ${a.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl">
            {!a.archived_at && <>
              <DropdownMenuItem onSelect={() => onAddTx(a)}><Plus className="mr-2 h-4 w-4" />Add transaction</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onTransfer(a)}><ArrowLeftRight className="mr-2 h-4 w-4" />Transfer from here</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onReconcile(a)}><Scale className="mr-2 h-4 w-4" />Reconcile</DropdownMenuItem>
              <DropdownMenuSeparator />
            </>}
            <DropdownMenuItem onSelect={() => onEdit(a)}><Pencil className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => archive(a, !a.archived_at)}>
              {a.archived_at ? <><ArchiveRestore className="mr-2 h-4 w-4" />Restore</> : <><Archive className="mr-2 h-4 w-4" />Archive</>}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </li>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-end"><Button className="rounded-full" onClick={onAdd}><Plus className="mr-2 h-4 w-4" />Add account</Button></div>
      {groups.map(g => (
        <section key={g.id} aria-labelledby={`grp-${g.id}`}>
          <h2 id={`grp-${g.id}`} className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><g.icon className="h-4 w-4" />{g.title}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{g.items.map(card)}</ul>
        </section>
      ))}
      {archived.length > 0 && (
        <section>
          <button type="button" onClick={() => setShowArchived(s => !s)} className="text-sm text-muted-foreground underline-offset-4 hover:underline" aria-expanded={showArchived}>
            {showArchived ? "Hide" : "Show"} {archived.length} archived {archived.length === 1 ? "account" : "accounts"}
          </button>
          {showArchived && <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{archived.map(card)}</ul>}
        </section>
      )}
      <AccountSheet account={open} data={data} onClose={() => setOpen(null)} onReconcile={onReconcile} />
    </div>
  );
}

function AccountSheet({ account, data, onClose, onReconcile }: { account: Account | null; data: FinData; onClose: () => void; onReconcile: (a: Account) => void }) {
  const recon = useReconciliations(account?.id ?? null);
  const txs = useMemo(() => account ? data.transactions.filter(t => t.account_id === account.id).sort((a, b) => b.occurred_on.localeCompare(a.occurred_on)) : [], [account, data.transactions]);
  const history = useMemo(() => account
    ? balanceHistory([{ ...account, pocket: "business" }], txs, "business", { from: account.opening_date, to: todayIso() }, "net", 80) : [], [account, txs]);
  const native = account ? fromMinor(balances([account], txs).get(account.id) ?? 0) : 0;

  return (
    <Sheet open={!!account} onOpenChange={o => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {account && <>
          <SheetHeader className="text-left">
            <SheetTitle>{account.name}</SheetTitle>
            <SheetDescription>{[account.institution, ACCOUNT_KINDS[account.kind].label, POCKETS[account.pocket]].filter(Boolean).join(" · ")}</SheetDescription>
          </SheetHeader>
          <p className="mt-5 text-3xl font-bold tracking-tight"><NativeMoney value={native} currency={account.currency} /></p>
          <p className="mt-1 text-xs text-muted-foreground">Since {format(parseISO(account.opening_date), "d MMM yyyy")} · opened with {formatMoney(account.opening_balance, account.currency)}</p>
          <div className="mt-5"><Suspense fallback={<SkeletonBlock className="h-48 rounded-2xl" />}><BalanceChart data={history} label="Balance" height="h-48" /></Suspense></div>
          <Button variant="outline" className="mt-4 rounded-full" onClick={() => onReconcile(account)}><Scale className="mr-2 h-4 w-4" />Reconcile with statement</Button>

          {!!recon.data?.length && (
            <section className="mt-6">
              <h3 className="mb-2 text-sm font-semibold">Reconciliations</h3>
              <ul className="divide-y divide-border/60 rounded-2xl border border-border/60">
                {recon.data.map(r => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span>{format(parseISO(r.as_of), "d MMM yyyy")}<span className="block text-xs text-muted-foreground">{r.note ?? "Statement check"}</span></span>
                    <span className="text-right">{r.difference === 0 ? <Pill tone="accent">Matched</Pill> : <Pill tone="warning">{r.adjustment_tx_id ? "Adjusted" : "Off"} {formatMoney(r.difference, account.currency, { cents: true })}</Pill>}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-6">
            <h3 className="mb-2 text-sm font-semibold">Recent activity</h3>
            {txs.length === 0 ? <p className="text-sm text-muted-foreground">Nothing recorded yet.</p> : (
              <ul className="divide-y divide-border/60 rounded-2xl border border-border/60">
                {txs.slice(0, 12).map((t: FinTx) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="min-w-0"><span className="block truncate">{t.description}</span><span className="text-xs text-muted-foreground">{format(parseISO(t.occurred_on), "d MMM")}</span></span>
                    <span className={cn("shrink-0 font-medium", t.amount > 0 && "text-emerald-700 dark:text-emerald-400")}><NativeMoney value={t.amount} currency={account.currency} cents /></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>}
      </SheetContent>
    </Sheet>
  );
}
