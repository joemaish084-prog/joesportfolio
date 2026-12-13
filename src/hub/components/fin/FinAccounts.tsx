import { Suspense, lazy, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import {
  ArchiveRestore, ArrowLeftRight, Banknote, Briefcase, CreditCard, Landmark, LineChart, MoreHorizontal, Pencil, PiggyBank,
  Plus, Scale, Smartphone, Users, Wallet, Archive, ArrowUpRight, type LucideIcon,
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
import { fromMinor } from "../../lib/money";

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
    if (archivedFlag && b !== 0 && !window.confirm(`${a.name} still has a balance. Archive it anyway? It stays in your history, but stops counting towards your totals.`)) return;
    action.mutate({ kind: "archive", id: a.id, archived: archivedFlag }, {
      onSuccess: () => toast.success(archivedFlag ? "Account archived" : "Account restored"),
      onError: e => toast.error(e.message),
    });
  }

  if (!live.length && !archived.length) {
    return <div className="hub-card !shadow-none"><EmptyState icon={Wallet} title="No accounts yet" description="Add a bank, M-Pesa, savings or investment account."
      action={<Button className="fin-primary rounded-xl" onClick={onAdd}><Plus />Add account</Button>} /></div>;
  }

  const card = (a: Account) => {
    const Icon = KIND_ICON[a.kind];
    const k = ACCOUNT_KINDS[a.kind];
    const native = fromMinor(bal.get(a.id) ?? 0);
    const kesValue = fromMinor(toBase(bal.get(a.id) ?? 0, a));
    return (
      <li key={a.id} className="hub-card hub-card-interactive relative min-w-0">
        <button type="button" onClick={() => setOpen(a)} className="group flex h-full w-full flex-col rounded-[inherit] p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
          aria-label={`Open ${a.name}`} aria-describedby={`fin-account-kind-${a.id} fin-account-balance-${a.id}`}>
          <div className="flex w-full items-start gap-3 pr-9">
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", k.liability ? "bg-secondary text-muted-foreground" : "bg-tint text-on-tint")}><Icon className="size-5" aria-hidden /></span>
            <div className="min-w-0">
              <p className="break-words font-semibold leading-snug [overflow-wrap:anywhere]">{a.name}</p>
              <p id={`fin-account-kind-${a.id}`} className="mt-0.5 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">{[a.institution, k.label].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          <div id={`fin-account-balance-${a.id}`} className="mt-4 w-full flex-1 pb-4">
            <p className="text-xs font-medium text-muted-foreground">{k.liability ? "Owed" : native < 0 ? "Negative balance" : "Balance"}</p>
            <p className={cn("mt-0.5 text-2xl font-semibold leading-tight tracking-tight", native < 0 && !k.liability && "text-warning")}>
              <NativeMoney className="fin-amount" value={k.liability ? -native : native} currency={a.currency} />
            </p>
            {a.currency !== "KES" && <p className="mt-1 text-xs text-muted-foreground">≈ <Money className="fin-amount" value={kesValue} /></p>}
          </div>
          <div className="flex w-full items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-xs text-muted-foreground">
            <span>{a.archived_at ? "Archived" : last.get(a.id) ? `Last activity ${format(parseISO(last.get(a.id)!), "d MMM")}` : "No activity yet"}</span>
            <ArrowUpRight className="size-4 shrink-0 group-hover:text-foreground" aria-hidden />
          </div>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="absolute right-2 top-2 size-10 rounded-lg" aria-label={`Actions for ${a.name}`}><MoreHorizontal /></Button>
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
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 py-1">
        <h2 className="text-xl font-semibold tracking-tight">Your accounts</h2>
        <Button className="fin-primary rounded-xl" onClick={onAdd}><Plus />Add account</Button>
      </div>
      {groups.map(g => (
        <section key={g.id} aria-labelledby={`grp-${g.id}`}>
          <h3 id={`grp-${g.id}`} className="mb-3 flex items-center gap-2 text-sm font-semibold"><g.icon className="size-4 text-muted-foreground" aria-hidden />{g.title}<span className="hub-tabular font-normal text-muted-foreground">{g.items.length}</span></h3>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{g.items.map(card)}</ul>
        </section>
      ))}
      {archived.length > 0 && (
        <section>
          <button type="button" onClick={() => setShowArchived(s => !s)} className="rounded text-sm text-muted-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-expanded={showArchived}>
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
  const owed = account && ACCOUNT_KINDS[account.kind].liability;
  const Icon = account ? KIND_ICON[account.kind] : Wallet;

  return (
    <Sheet open={!!account} onOpenChange={o => !o && onClose()}>
      <SheetContent className="fin-contrast w-full overflow-y-auto p-4 pt-10 sm:max-w-xl sm:p-6 sm:pt-10">
        {account && <>
          <SheetHeader className="flex-row items-start gap-3 space-y-0 pr-6 text-left">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-tint text-on-tint"><Icon className="size-5" aria-hidden /></span>
            <div className="min-w-0">
              <SheetTitle className="break-words text-xl [overflow-wrap:anywhere]">{account.name}</SheetTitle>
              <SheetDescription>{[account.institution, ACCOUNT_KINDS[account.kind].label, POCKETS[account.pocket]].filter(Boolean).join(" · ")}</SheetDescription>
            </div>
          </SheetHeader>
          <section className="hub-card mt-5 !shadow-none p-4 sm:p-5" aria-labelledby="fin-account-balance">
            <h3 id="fin-account-balance" className="text-sm font-medium text-muted-foreground">{owed ? "Owed" : "Current balance"}</h3>
            <p className="mt-1 text-3xl font-semibold tracking-tight"><NativeMoney className="fin-amount" value={owed ? -native : native} currency={account.currency} /></p>
            <p className="mt-2 text-xs text-muted-foreground">Opened {format(parseISO(account.opening_date), "d MMM yyyy")} with <NativeMoney value={account.opening_balance} currency={account.currency} /></p>
            <div className="mt-4 border-t border-border/70 pt-3">
              <Suspense fallback={<SkeletonBlock className="h-48 motion-reduce:animate-none" />}><BalanceChart data={history} label="Balance" height="h-48" /></Suspense>
            </div>
          </section>
          <Button variant="outline" className="mt-4 rounded-xl" onClick={() => onReconcile(account)}><Scale />Reconcile with statement</Button>

          {!!recon.data?.length && (
            <section className="mt-6">
              <h3 className="mb-2 text-sm font-semibold">Reconciliations</h3>
              <ul className="divide-y divide-border/60 rounded-2xl border border-border/60">
                {recon.data.map(r => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="min-w-0">{format(parseISO(r.as_of), "d MMM yyyy")}<span className="block break-words text-xs text-muted-foreground">{r.note ?? "Statement check"}</span></span>
                    <span className="text-right">{r.difference === 0 ? <Pill tone="neutral">Matched</Pill> : <Pill tone={r.adjustment_tx_id ? "neutral" : "warning"} className="inline-flex flex-wrap justify-end gap-1">
                      {r.adjustment_tx_id ? "Adjusted" : "Off"} <NativeMoney value={r.difference} currency={account.currency} cents />
                    </Pill>}</span>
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
