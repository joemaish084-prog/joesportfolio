import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./queries";
import type { Account, FinCategory, FinTransfer, FinTx, TransferPurpose } from "./finCentre";
import type { Budget, Goal, GoalKind } from "./finPlan";

// Finance Centre data. The fin_* tables are newer than the generated hub types,
// so this talks to them through an untyped client and normalises every row.

const raw = supabase as unknown as SupabaseClient;
const KEY = ["hub", "fin"] as const;
const PAGE = 1000;

const missingTable = (code?: string) => code === "PGRST205" || code === "42P01";
const num = (v: unknown) => Number(v ?? 0);

async function fetchAll<T>(table: string, order: string, map: (row: Record<string, unknown>) => T) {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await raw.from(table).select("*").order(order, { ascending: false }).order("id").range(from, from + PAGE - 1);
    if (error) return { error };
    out.push(...(data as Record<string, unknown>[]).map(map));
    if (data.length < PAGE) return { rows: out };
  }
}

const account = (r: Record<string, unknown>): Account => ({
  ...(r as unknown as Account), base_rate: num(r.base_rate), opening_balance: num(r.opening_balance),
});
const tx = (r: Record<string, unknown>): FinTx => ({ ...(r as unknown as FinTx), amount: num(r.amount) });
const transfer = (r: Record<string, unknown>): FinTransfer => ({
  ...(r as unknown as FinTransfer), amount_out: num(r.amount_out), amount_in: num(r.amount_in), fee: num(r.fee),
});

export type FinData = {
  /** True when the fin_* migration hasn't been applied to this database yet. */
  missing: boolean;
  accounts: Account[];
  categories: FinCategory[];
  transactions: FinTx[];
  transfers: FinTransfer[];
};

export function useFinData() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<FinData> => {
      const [accounts, categories, transactions, transfers] = await Promise.all([
        fetchAll("fin_accounts", "created_at", account),
        fetchAll("fin_categories", "name", r => r as unknown as FinCategory),
        fetchAll("fin_transactions", "occurred_on", tx),
        fetchAll("fin_transfers", "occurred_on", transfer),
      ]);
      for (const r of [accounts, categories, transactions, transfers]) {
        if (r.error) {
          if (missingTable(r.error.code)) return { missing: true, accounts: [], categories: [], transactions: [], transfers: [] };
          throw new Error(r.error.message);
        }
      }
      return {
        missing: false,
        accounts: accounts.rows as Account[],
        categories: categories.rows as FinCategory[],
        transactions: transactions.rows as FinTx[],
        transfers: transfers.rows as FinTransfer[],
      };
    },
  });
}

export type AccountValues = Pick<Account, "name" | "kind" | "pocket" | "institution" | "currency" | "base_rate" | "opening_balance" | "opening_date" | "notes">;
export type TxValues = {
  account_id: string; occurred_on: string; amount: number; kind: "income" | "expense";
  category_id: string | null; description: string; counterparty: string | null; notes: string | null;
};
export type TransferValues = {
  from: string; to: string; amountOut: number; amountIn: number | null; fee: number;
  date: string; purpose: TransferPurpose; note: string | null;
};

type Action =
  | { kind: "account"; id?: string; values: AccountValues }
  | { kind: "archive"; id: string; archived: boolean }
  | { kind: "tx"; id?: string; values: TxValues }
  | { kind: "delete-tx"; id: string }
  | { kind: "delete-txs"; ids: string[] }
  | { kind: "transfer"; values: TransferValues }
  | { kind: "delete-transfer"; id: string }
  | { kind: "reconcile"; account: string; asOf: string; statement: number; post: boolean; note: string | null };

export function useFinAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: Action) => {
      switch (a.kind) {
        case "account":
          return unwrap(await (a.id
            ? raw.from("fin_accounts").update(a.values).eq("id", a.id)
            : raw.from("fin_accounts").insert(a.values)).select().single());
        case "archive":
          return unwrap(await raw.from("fin_accounts").update({ archived_at: a.archived ? new Date().toISOString() : null }).eq("id", a.id).select().single());
        case "tx":
          return unwrap(await (a.id
            ? raw.from("fin_transactions").update(a.values).eq("id", a.id)
            : raw.from("fin_transactions").insert(a.values)).select().single());
        case "delete-tx":
          return unwrap(await raw.from("fin_transactions").delete().eq("id", a.id).select().single());
        case "delete-txs": {
          const rows = unwrap(await raw.from("fin_transactions").delete().in("id", a.ids).select("id")) as unknown[];
          if (rows.length !== a.ids.length) throw new Error("Some transactions could not be deleted (transfers and adjustments are permanent).");
          return rows;
        }
        case "transfer":
          return unwrap(await raw.rpc("fin_create_transfer", {
            p_from: a.values.from, p_to: a.values.to, p_amount_out: a.values.amountOut, p_amount_in: a.values.amountIn,
            p_fee: a.values.fee, p_date: a.values.date, p_purpose: a.values.purpose, p_note: a.values.note,
          }));
        case "delete-transfer":
          return unwrap(await raw.rpc("fin_delete_transfer", { p_id: a.id }));
        case "reconcile":
          return unwrap(await raw.rpc("fin_reconcile", {
            p_account: a.account, p_as_of: a.asOf, p_statement_balance: a.statement, p_post_adjustment: a.post, p_note: a.note,
          }));
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export type AuditRow = {
  id: number; at: string; actor: string | null; table_name: string; row_id: string;
  action: "insert" | "update" | "delete"; old_row: Record<string, unknown> | null; new_row: Record<string, unknown> | null;
};

/** Newest changes first. Enabled only when the history panel is open. */
export function useFinAudit(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "audit"],
    enabled,
    queryFn: async () => unwrap(await raw.from("fin_audit_log").select("*").order("id", { ascending: false }).limit(100)) as AuditRow[],
  });
}

export type Reconciliation = {
  id: string; account_id: string; as_of: string; statement_balance: number; book_balance: number;
  difference: number; adjustment_tx_id: string | null; note: string | null; created_at: string;
};
export function useReconciliations(accountId: string | null) {
  return useQuery({
    queryKey: [...KEY, "recon", accountId],
    enabled: !!accountId,
    queryFn: async () => (unwrap(await raw.from("fin_reconciliations").select("*").eq("account_id", accountId!).order("created_at", { ascending: false }).limit(20)) as Record<string, unknown>[])
      .map(r => ({ ...r, statement_balance: num(r.statement_balance), book_balance: num(r.book_balance), difference: num(r.difference) }) as Reconciliation),
  });
}

// ---------------------------------------------------------------- budgets and goals

export type FinPlanData = {
  /** True when the budgets and goals migration hasn't been applied to this database yet. */
  missing: boolean;
  budgets: Budget[];
  goals: Goal[];
};

/** Separate from useFinData so a database with only phase 1 applied keeps working. */
export function useFinPlan() {
  return useQuery({
    queryKey: [...KEY, "plan"],
    queryFn: async (): Promise<FinPlanData> => {
      const [budgets, goals] = await Promise.all([
        fetchAll("fin_budgets", "created_at", r => ({ ...(r as unknown as Budget), monthly_amount: num(r.monthly_amount) })),
        fetchAll("fin_goals", "created_at", r => ({ ...(r as unknown as Goal), target_amount: num(r.target_amount) })),
      ]);
      for (const r of [budgets, goals]) {
        if (r.error) {
          if (missingTable(r.error.code)) return { missing: true, budgets: [], goals: [] };
          throw new Error(r.error.message);
        }
      }
      return { missing: false, budgets: budgets.rows as Budget[], goals: goals.rows as Goal[] };
    },
  });
}

export type GoalValues = { name: string; kind: GoalKind; target_amount: number; account_id: string; target_date: string | null };

type PlanAction =
  | { kind: "budget"; id?: string; categoryId: string; amount: number }
  | { kind: "delete-budget"; id: string }
  | { kind: "goal"; id?: string; values: GoalValues }
  | { kind: "archive-goal"; id: string; archived: boolean }
  | { kind: "delete-goal"; id: string };

export function useFinPlanAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: PlanAction) => {
      switch (a.kind) {
        case "budget":
          return unwrap(await (a.id
            ? raw.from("fin_budgets").update({ monthly_amount: a.amount }).eq("id", a.id)
            : raw.from("fin_budgets").insert({ category_id: a.categoryId, monthly_amount: a.amount })).select().single());
        case "delete-budget":
          return unwrap(await raw.from("fin_budgets").delete().eq("id", a.id).select().single());
        case "goal":
          return unwrap(await (a.id
            ? raw.from("fin_goals").update(a.values).eq("id", a.id)
            : raw.from("fin_goals").insert(a.values)).select().single());
        case "archive-goal":
          return unwrap(await raw.from("fin_goals").update({ archived_at: a.archived ? new Date().toISOString() : null }).eq("id", a.id).select().single());
        case "delete-goal":
          return unwrap(await raw.from("fin_goals").delete().eq("id", a.id).select().single());
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
