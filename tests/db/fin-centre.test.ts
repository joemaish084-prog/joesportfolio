import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, migration, type Db } from "./harness";

// Finance Centre phase 1: accounts, ledger legs, transfers, reconciliation,
// audit log and access. Money is checked against the database, not the UI.

type Acc = { id: string };
const bal = async (db: Db, id: string) =>
  Number((await db.admin<{ balance: string }>("select balance from public.fin_account_balances where account_id = $1", [id]))[0].balance);

async function account(db: Db, name: string, o: Record<string, unknown> = {}) {
  const v = { kind: "bank", pocket: "business", currency: "KES", base_rate: 1, opening_balance: 0, opening_date: "2026-01-01", ...o };
  const [{ id }] = await db.as<Acc>(db.owner,
    `insert into public.fin_accounts (name, kind, pocket, currency, base_rate, opening_balance, opening_date)
     values ($1,$2,$3,$4,$5,$6,$7) returning id`,
    [name, v.kind, v.pocket, v.currency, v.base_rate, v.opening_balance, v.opening_date]);
  return id;
}

describe("finance centre: access", () => {
  let db: Db;
  let editor: string;
  let acc: string;
  beforeAll(async () => {
    db = await createDb();
    editor = crypto.randomUUID();
    await db.admin("insert into auth.users(id,email) values ($1,'fin-editor@example.test')", [editor]);
    await db.as(db.owner, "select public.hub_save_member('fin-editor@example.test','Ed','','','editor',true,null)");
    acc = await account(db, "Owner bank", { opening_balance: 1000 });
  });
  afterAll(() => db?.close());

  it("lets the owner read and write", async () => {
    expect(await db.as(db.owner, "select name from public.fin_accounts")).toEqual([{ name: "Owner bank" }]);
  });

  it("denies editors, anon and unrelated users on every table and function", async () => {
    for (const t of ["fin_accounts", "fin_categories", "fin_transactions", "fin_transfers", "fin_reconciliations", "fin_audit_log", "fin_account_balances"]) {
      expect(await db.as(editor, `select * from public.${t}`)).toEqual([]);
      await expect(db.as("anon", `select * from public.${t}`)).rejects.toThrow(/permission denied/);
    }
    await expect(db.as(editor, "insert into public.fin_accounts(name,kind,pocket) values ('x','bank','personal')")).rejects.toThrow(/row-level security/);
    await expect(db.as(editor, "select public.fin_create_transfer($1,$1,1,1,0,current_date,'transfer',null)", [acc])).rejects.toThrow(/Finance access/);
    await expect(db.as(editor, "select public.fin_reconcile($1,current_date,0,true,null)", [acc])).rejects.toThrow(/Finance access/);
    await expect(db.as(editor, "select public.fin_delete_transfer(gen_random_uuid())")).rejects.toThrow(/Finance access/);
  });
});

describe("finance centre: accounts and transactions", () => {
  let db: Db;
  beforeAll(async () => { db = await createDb(); });
  afterAll(() => db?.close());

  it("computes balances as opening plus every transaction", async () => {
    const a = await account(db, "Main", { opening_balance: 5000 });
    const [income, expense] = await db.admin<{ id: string }>("select id from public.fin_categories where name in ('Client payments','Software & subscriptions') order by kind desc");
    await db.as(db.owner, "insert into public.fin_transactions(account_id,occurred_on,amount,kind,category_id,description) values ($1,'2026-02-01',2500.50,'income',$2,'Invoice paid')", [a, income.id]);
    await db.as(db.owner, "insert into public.fin_transactions(account_id,occurred_on,amount,kind,category_id,description) values ($1,'2026-02-02',-300.25,'expense',$2,'Hosting')", [a, expense.id]);
    expect(await bal(db, a)).toBe(7200.25);
  });

  it("enforces the sign of each transaction kind and required descriptions", async () => {
    const a = await account(db, "Signs");
    const ins = (amount: number, kind: string, desc = "x") =>
      db.as(db.owner, "insert into public.fin_transactions(account_id,occurred_on,amount,kind,description) values ($1,'2026-02-01',$2,$3,$4)", [a, amount, kind, desc]);
    await expect(ins(-5, "income")).rejects.toThrow();
    await expect(ins(5, "expense")).rejects.toThrow();
    await expect(ins(0, "expense")).rejects.toThrow();
    await expect(ins(-5, "expense", "  ")).rejects.toThrow();
    await expect(ins(1e12, "income")).rejects.toThrow();
    await expect(ins(-5, "transfer_out")).rejects.toThrow(/row-level security|transfer/);
    await expect(ins(5, "adjustment")).rejects.toThrow(/row-level security/);
  });

  it("rejects the wrong category type, archived accounts and pre-opening dates", async () => {
    const a = await account(db, "Rules", { opening_date: "2026-03-01" });
    const [{ id: incomeCat }] = await db.admin<{ id: string }>("select id from public.fin_categories where kind='income' limit 1");
    await expect(db.as(db.owner, "insert into public.fin_transactions(account_id,occurred_on,amount,kind,category_id,description) values ($1,'2026-03-02',-5,'expense',$2,'x')", [a, incomeCat])).rejects.toThrow(/category/i);
    await expect(db.as(db.owner, "insert into public.fin_transactions(account_id,occurred_on,amount,kind,description) values ($1,'2026-02-28',-5,'expense','early')", [a])).rejects.toThrow(/opening/i);
    await db.as(db.owner, "update public.fin_accounts set archived_at = now() where id = $1", [a]);
    await expect(db.as(db.owner, "insert into public.fin_transactions(account_id,occurred_on,amount,kind,description) values ($1,'2026-03-05',-5,'expense','late')", [a])).rejects.toThrow(/archived/i);
  });

  it("keeps liabilities negative and protects history when accounts change", async () => {
    const card = await account(db, "Card", { kind: "credit_card", opening_balance: -12000 });
    expect(await bal(db, card)).toBe(-12000);
    const a = await account(db, "History", { opening_balance: 100 });
    await db.as(db.owner, "insert into public.fin_transactions(account_id,occurred_on,amount,kind,description) values ($1,'2026-02-01',-5,'expense','x')", [a]);
    await expect(db.as(db.owner, "update public.fin_accounts set currency='USD', base_rate=130 where id=$1", [a])).rejects.toThrow(/currency/i);
    await expect(db.as(db.owner, "update public.fin_accounts set opening_date='2026-03-01' where id=$1", [a])).rejects.toThrow(/opening/i);
    await expect(db.as(db.owner, "delete from public.fin_accounts where id=$1", [a])).rejects.toThrow();
  });

  it("requires a manual rate for non-KES accounts", async () => {
    await expect(account(db, "USD wallet", { currency: "USD", base_rate: 1 })).rejects.toThrow();
    const usd = await account(db, "USD ok", { currency: "USD", base_rate: 129.5 });
    expect(usd).toBeTruthy();
  });
});

describe("finance centre: transfers", () => {
  let db: Db;
  let biz: string; let personal: string; let savings: string; let usd: string;
  beforeAll(async () => {
    db = await createDb();
    biz = await account(db, "Business", { opening_balance: 100000 });
    personal = await account(db, "Personal", { pocket: "personal", opening_balance: 2000 });
    savings = await account(db, "Savings", { kind: "savings", pocket: "personal" });
    usd = await account(db, "USD", { currency: "USD", base_rate: 130, pocket: "personal", opening_balance: 10 });
  });
  afterAll(() => db?.close());

  const transfer = (from: string, to: string, out: number, inn: number | null, fee: number, purpose = "transfer", date = "2026-02-10") =>
    db.as<{ id: string }>(db.owner, "select public.fin_create_transfer($1,$2,$3,$4,$5,$6::date,$7,'note') as id", [from, to, out, inn, fee, date, purpose]);

  it("moves money between accounts without creating income or expense", async () => {
    await transfer(biz, savings, 20000, null, 0, "savings");
    expect(await bal(db, biz)).toBe(80000);
    expect(await bal(db, savings)).toBe(20000);
    const kinds = await db.admin<{ kind: string }>("select distinct kind from public.fin_transactions where account_id in ($1,$2) order by 1", [biz, savings]);
    expect(kinds.map(k => k.kind)).toEqual(["transfer_in", "transfer_out"]);
  });

  it("books the fee as a separate cost on the sending account and keeps the total conserved", async () => {
    const before = await bal(db, biz) + await bal(db, personal);
    await transfer(biz, personal, 10000, null, 50, "owner_drawing");
    expect(await bal(db, biz)).toBe(80000 - 10000 - 50 - 20000 + 20000);
    expect(await bal(db, personal)).toBe(12000);
    expect(await bal(db, biz) + await bal(db, personal)).toBe(before - 50);
    const fee = await db.admin<{ amount: string }>("select amount from public.fin_transactions where kind='transfer_fee'");
    expect(fee.map(f => Number(f.amount))).toEqual([-50]);
  });

  it("supports multi-currency transfers with an explicit received amount", async () => {
    await transfer(personal, usd, 13000, 100, 0);
    expect(await bal(db, usd)).toBe(110);
    await expect(transfer(personal, usd, 1000, null, 0)).rejects.toThrow(/received amount/i);
    await expect(transfer(personal, savings, 1000, 900, 0)).rejects.toThrow(/same currency/i);
  });

  it("only allows owner drawings from business to personal", async () => {
    await expect(transfer(personal, biz, 100, null, 0, "owner_drawing")).rejects.toThrow(/drawing/i);
    await expect(transfer(personal, savings, 100, null, 0, "owner_drawing")).rejects.toThrow(/drawing/i);
    await transfer(personal, biz, 100, null, 0, "owner_contribution");
  });

  it("rejects bad transfers", async () => {
    await expect(transfer(biz, biz, 100, null, 0)).rejects.toThrow();
    await expect(transfer(biz, savings, 0, null, 0)).rejects.toThrow();
    await expect(transfer(biz, savings, 100, null, -1)).rejects.toThrow();
    await expect(transfer(biz, savings, 100.005, null, 0)).rejects.toThrow();
    await expect(transfer(biz, savings, 100, null, 0, "gift")).rejects.toThrow();
    await expect(transfer(biz, "00000000-0000-0000-0000-000000000000", 100, null, 0)).rejects.toThrow(/account/i);
  });

  it("cannot be edited or have a single leg deleted, only deleted whole", async () => {
    const [{ id }] = await transfer(biz, savings, 500, null, 0);
    await expect(db.as(db.owner, "update public.fin_transactions set amount = -1 where transfer_id = $1 and kind='transfer_out'", [id])).resolves.toEqual([]);
    await db.as(db.owner, "delete from public.fin_transactions where transfer_id = $1", [id]);
    expect(Number((await db.admin<{ n: string }>("select count(*) n from public.fin_transactions where transfer_id=$1", [id]))[0].n)).toBe(2);
    await expect(db.as(db.owner, "delete from public.fin_transfers where id = $1", [id])).rejects.toThrow(/permission denied/);
    const before = await bal(db, savings);
    await db.as(db.owner, "select public.fin_delete_transfer($1)", [id]);
    expect(await bal(db, savings)).toBe(before - 500);
    expect(Number((await db.admin<{ n: string }>("select count(*) n from public.fin_transactions where transfer_id=$1", [id]))[0].n)).toBe(0);
  });

  it("never lets total ledger legs drift: every same-currency transfer nets to its fee", async () => {
    const rows = await db.admin<{ net: string }>(
      `select sum(t.amount) net from public.fin_transactions t join public.fin_accounts a on a.id = t.account_id
       where t.transfer_id is not null and a.currency = 'KES' group by t.transfer_id`);
    for (const r of rows) expect(Number(r.net)).toBeLessThanOrEqual(0);
  });
});

describe("finance centre: reconciliation and audit", () => {
  let db: Db;
  let a: string;
  beforeAll(async () => {
    db = await createDb();
    a = await account(db, "Recon", { opening_balance: 1000 });
    await db.as(db.owner, "insert into public.fin_transactions(account_id,occurred_on,amount,kind,description) values ($1,'2026-02-01',-200,'expense','x')", [a]);
  });
  afterAll(() => db?.close());

  it("records a clean match without adjusting anything", async () => {
    const [r] = await db.as<{ difference: string; adjustment_tx_id: string | null }>(db.owner, "select * from public.fin_reconcile($1,'2026-02-28',800,true,'ok')", [a]);
    expect(Number(r.difference)).toBe(0);
    expect(r.adjustment_tx_id).toBeNull();
    expect(await bal(db, a)).toBe(800);
  });

  it("posts an auditable adjustment for a difference, only when asked", async () => {
    const [noPost] = await db.as<{ difference: string; adjustment_tx_id: string | null }>(db.owner, "select * from public.fin_reconcile($1,'2026-02-28',790.5,false,'check')", [a]);
    expect(Number(noPost.difference)).toBe(-9.5);
    expect(noPost.adjustment_tx_id).toBeNull();
    expect(await bal(db, a)).toBe(800);
    const [post] = await db.as<{ adjustment_tx_id: string }>(db.owner, "select * from public.fin_reconcile($1,'2026-02-28',790.5,true,'bank fee')", [a]);
    expect(post.adjustment_tx_id).toBeTruthy();
    expect(await bal(db, a)).toBe(790.5);
    const adj = await db.admin<{ kind: string; amount: string; description: string }>("select kind, amount, description from public.fin_transactions where id = $1", [post.adjustment_tx_id]);
    expect(adj[0].kind).toBe("adjustment");
    expect(Number(adj[0].amount)).toBe(-9.5);
    expect(adj[0].description).toMatch(/bank fee/);
  });

  it("makes adjustments permanent", async () => {
    await expect(db.as(db.owner, "delete from public.fin_transactions where kind='adjustment'")).resolves.toEqual([]);
    expect(Number((await db.admin<{ n: string }>("select count(*) n from public.fin_transactions where kind='adjustment'"))[0].n)).toBe(1);
  });

  it("logs changes with who and before/after values, and the log cannot be edited", async () => {
    const [t] = await db.as<{ id: string }>(db.owner, "insert into public.fin_transactions(account_id,occurred_on,amount,kind,description) values ($1,'2026-03-01',-10,'expense','audit me') returning id", [a]);
    await db.as(db.owner, "update public.fin_transactions set amount = -12 where id = $1", [t.id]);
    await db.as(db.owner, "delete from public.fin_transactions where id = $1", [t.id]);
    const log = await db.as<{ action: string; actor: string; old_row: { amount: string } | null; new_row: { amount: string } | null }>(
      db.owner, "select action, actor, old_row, new_row from public.fin_audit_log where row_id = $1 order by id", [t.id]);
    expect(log.map(l => l.action)).toEqual(["insert", "update", "delete"]);
    expect(log[0].actor).toBe(db.owner);
    expect(Number(log[1].old_row!.amount)).toBe(-10);
    expect(Number(log[1].new_row!.amount)).toBe(-12);
    await expect(db.as(db.owner, "update public.fin_audit_log set action = 'x'")).rejects.toThrow(/permission denied/);
    await expect(db.as(db.owner, "delete from public.fin_audit_log")).rejects.toThrow(/permission denied/);
    await expect(db.as(db.owner, "insert into public.fin_audit_log(table_name,row_id,action) values ('x',gen_random_uuid(),'insert')")).rejects.toThrow(/permission denied/);
  });
});

describe("finance centre: rollback", () => {
  it("removes only its own objects and leaves existing finance data alone", async () => {
    const db = await createDb();
    try {
      const [{ id }] = await db.as<{ id: string }>(db.owner, "insert into public.clients(name) values ('Keep me') returning id");
      await db.as(db.owner, "insert into public.invoices(client_id,number,amount) values ($1,'KEEP-1',500)", [id]);
      // Newest first: budgets and goals depend on phase 1's accounts and categories.
      await db.pg.exec(migration("20261213010000_finance_centre_budgets_goals.rollback.sql"));
      await db.pg.exec(migration("20261213000000_finance_centre_phase1.rollback.sql"));
      const left = await db.admin<{ n: string }>("select count(*) n from pg_class where relname like 'fin\\_%' and relkind in ('r','v')");
      expect(Number(left[0].n)).toBe(0);
      expect(await db.admin("select number from public.invoices")).toEqual([{ number: "KEEP-1" }]);
      await db.pg.exec(migration("20261213000000_finance_centre_phase1.sql"));
    } finally { await db.close(); }
  });
});
