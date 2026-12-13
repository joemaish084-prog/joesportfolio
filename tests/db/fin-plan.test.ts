import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, migration, type Db } from "./harness";

// Finance Centre budgets and savings goals: owner-only access, validity rules,
// audit trail and a clean rollback.

describe("finance centre: budgets and goals", () => {
  let db: Db;
  let editor: string;
  let expenseCat: string;
  let incomeCat: string;
  let savings: string;
  let card: string;

  const newAccount = async (name: string, kind: string) =>
    (await db.as<{ id: string }>(db.owner,
      "insert into public.fin_accounts (name, kind, pocket) values ($1,$2,'personal') returning id", [name, kind]))[0].id;

  beforeAll(async () => {
    db = await createDb();
    editor = crypto.randomUUID();
    await db.admin("insert into auth.users(id,email) values ($1,'plan-editor@example.test')", [editor]);
    await db.as(db.owner, "select public.hub_save_member('plan-editor@example.test','Ed','','','editor',true,null)");
    expenseCat = (await db.admin<{ id: string }>("select id from public.fin_categories where name = 'Food & eating out'"))[0].id;
    incomeCat = (await db.admin<{ id: string }>("select id from public.fin_categories where name = 'Client payments'"))[0].id;
    savings = await newAccount("Emergency pot", "savings");
    card = await newAccount("Visa", "credit_card");
  });
  afterAll(() => db?.close());

  it("lets the owner set a budget and rejects a second one for the same category", async () => {
    await db.as(db.owner, "insert into public.fin_budgets(category_id, monthly_amount) values ($1, 15000)", [expenseCat]);
    expect(await db.as(db.owner, "select monthly_amount::float8 as m from public.fin_budgets")).toEqual([{ m: 15000 }]);
    await expect(db.as(db.owner, "insert into public.fin_budgets(category_id, monthly_amount) values ($1, 9000)", [expenseCat])).rejects.toThrow(/duplicate key/);
    await db.as(db.owner, "update public.fin_budgets set monthly_amount = 18000 where category_id = $1", [expenseCat]);
    expect(await db.as(db.owner, "select monthly_amount::float8 as m from public.fin_budgets")).toEqual([{ m: 18000 }]);
  });

  it("only budgets expense categories, with a positive limit", async () => {
    await expect(db.as(db.owner, "insert into public.fin_budgets(category_id, monthly_amount) values ($1, 100)", [incomeCat])).rejects.toThrow(/expense category/);
    const other = (await db.admin<{ id: string }>("select id from public.fin_categories where name = 'Transport'"))[0].id;
    await expect(db.as(db.owner, "insert into public.fin_budgets(category_id, monthly_amount) values ($1, 0)", [other])).rejects.toThrow(/check/);
    await expect(db.as(db.owner, "insert into public.fin_budgets(category_id, monthly_amount) values ($1, -5)", [other])).rejects.toThrow(/check/);
    // moving an existing budget onto an income category is refused too
    await expect(db.as(db.owner, "update public.fin_budgets set category_id = $1", [incomeCat])).rejects.toThrow(/expense category/);
  });

  it("creates goals on asset accounts only", async () => {
    await db.as(db.owner,
      "insert into public.fin_goals(name, kind, target_amount, account_id, target_date) values ('Six months of costs','emergency',300000,$1,'2027-06-30')", [savings]);
    expect(await db.as(db.owner, "select name, kind, target_amount::float8 as t from public.fin_goals")).toEqual([{ name: "Six months of costs", kind: "emergency", t: 300000 }]);
    await expect(db.as(db.owner, "insert into public.fin_goals(name, target_amount, account_id) values ('Pay card', 1000, $1)", [card])).rejects.toThrow(/asset account/);
    await expect(db.as(db.owner, "insert into public.fin_goals(name, target_amount, account_id) values ('Zero', 0, $1)", [savings])).rejects.toThrow(/check/);
    await expect(db.as(db.owner, "insert into public.fin_goals(name, kind, target_amount, account_id) values ('Bad','yacht',10,$1)", [savings])).rejects.toThrow(/check/);
    await expect(db.as(db.owner, "update public.fin_goals set account_id = $1", [card])).rejects.toThrow(/asset account/);
  });

  it("refuses to delete an account that backs a goal, but allows archiving it", async () => {
    await expect(db.as(db.owner, "delete from public.fin_accounts where id = $1", [savings])).rejects.toThrow(/foreign key|violates/);
    await db.as(db.owner, "update public.fin_accounts set archived_at = now() where id = $1", [savings]);
    const archived = await db.admin<{ n: string }>("select count(*) n from public.fin_goals where account_id = $1", [savings]);
    expect(Number(archived[0].n)).toBe(1);
    await db.as(db.owner, "update public.fin_accounts set archived_at = null where id = $1", [savings]);
  });

  it("removes a budget when its category is deleted", async () => {
    const [{ id }] = await db.as<{ id: string }>(db.owner, "insert into public.fin_categories(name, kind) values ('Temporary','expense') returning id");
    await db.as(db.owner, "insert into public.fin_budgets(category_id, monthly_amount) values ($1, 500)", [id]);
    await db.as(db.owner, "delete from public.fin_categories where id = $1", [id]);
    expect(await db.admin("select 1 from public.fin_budgets where category_id = $1", [id])).toEqual([]);
  });

  it("is invisible and read-only-denied for editors, anon and clients", async () => {
    for (const t of ["fin_budgets", "fin_goals"]) {
      expect(await db.as(editor, `select * from public.${t}`)).toEqual([]);
      await expect(db.as("anon", `select * from public.${t}`)).rejects.toThrow(/permission denied/);
    }
    // The guard trigger runs first and, as an editor, cannot see the category: either way the insert is refused.
    await expect(db.as(editor, "insert into public.fin_budgets(category_id, monthly_amount) values ($1, 1)", [expenseCat])).rejects.toThrow(/row-level security|expense category/);
    await expect(db.as(editor, "insert into public.fin_goals(name, target_amount, account_id) values ('x', 1, $1)", [savings])).rejects.toThrow(/row-level security/);
    // an editor's update or delete silently touches nothing
    await db.as(editor, "update public.fin_budgets set monthly_amount = 1");
    await db.as(editor, "delete from public.fin_goals");
    expect(await db.as(db.owner, "select monthly_amount::float8 as m from public.fin_budgets")).toEqual([{ m: 18000 }]);
    expect((await db.as(db.owner, "select 1 from public.fin_goals")).length).toBe(1);
  });

  it("writes budget and goal changes to the audit log", async () => {
    const [{ id }] = await db.as<{ id: string }>(db.owner, "select id from public.fin_goals");
    await db.as(db.owner, "update public.fin_goals set target_amount = 350000 where id = $1", [id]);
    const log = await db.as<{ action: string; old_t: number | null; new_t: number | null }>(
      db.owner,
      "select action, (old_row->>'target_amount')::float8 old_t, (new_row->>'target_amount')::float8 new_t from public.fin_audit_log where row_id = $1 order by id", [id]);
    expect(log.map(l => l.action)).toEqual(["insert", "update"]);
    expect(log[1]).toMatchObject({ old_t: 300000, new_t: 350000 });
    const budgetLog = await db.as(db.owner, "select action from public.fin_audit_log where table_name = 'fin_budgets'");
    expect(budgetLog.length).toBeGreaterThanOrEqual(2);
  });

  it("rolls back on its own and leaves phase 1 intact", async () => {
    const fresh = await createDb();
    try {
      await fresh.pg.exec(migration("20261213010000_finance_centre_budgets_goals.rollback.sql"));
      const left = await fresh.admin<{ n: string }>("select count(*) n from pg_class where relname in ('fin_budgets','fin_goals')");
      expect(Number(left[0].n)).toBe(0);
      const kept = await fresh.admin<{ n: string }>("select count(*) n from pg_class where relname in ('fin_accounts','fin_transactions','fin_categories')");
      expect(Number(kept[0].n)).toBe(3);
      await fresh.pg.exec(migration("20261213010000_finance_centre_budgets_goals.sql"));
    } finally { await fresh.close(); }
  });
});
