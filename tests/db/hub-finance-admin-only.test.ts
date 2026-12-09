import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, migration, type Db } from "./harness";

const FINANCE = "20261209000000_hub_finance_admin_only.sql";
const FINANCE_ROLLBACK = "20261209000000_hub_finance_admin_only.rollback.sql";
const save = "select public.hub_save_member($1,'Teammate','','',$2,true,$3::text[])";
const converted = ["tasks", "clients", "onboarding", "pipeline", "documents", "reports", "calendar", "achievements"];

async function addMember(db: Db, name: string, role: "admin" | "editor" | "contributor", sections: string[] | null) {
  const id = crypto.randomUUID();
  const email = `${name}@example.test`;
  await db.admin("insert into auth.users(id,email) values ($1,$2)", [id, email]);
  await db.as(db.owner, save, [email, role, sections]);
  return id;
}

async function addClient(db: Db) {
  const [{ id }] = await db.as<{ id: string }>(db.owner, "insert into public.clients(name) values ('Finance client') returning id");
  await db.as(db.owner, "insert into public.invoices(client_id,number,amount) values ($1,'FIN-1',1000)", [id]);
  await db.as(db.owner, "insert into public.payments(client_id,amount) values ($1,100)", [id]);
  return id;
}

describe("finance is admin-only and contributors read wins", () => {
  let db: Db;
  let client: string;
  let editor: string;
  let contributor: string;

  beforeAll(async () => {
    db = await createDb();
    client = await addClient(db);
    editor = await addMember(db, "fin-editor", "editor", null);
    contributor = await addMember(db, "fin-contributor", "contributor", ["tasks"]);
  });
  afterAll(() => db?.close());

  it("denies every finance source to editors, including all-sections editors", async () => {
    for (const table of ["invoices", "payments", "expenses", "hub_settings"]) {
      expect(await db.as(editor, `select * from public.${table}`)).toEqual([]);
    }
    await expect(db.as(editor, "insert into public.invoices(client_id,number,amount) values ($1,'DENIED',1)", [client]))
      .rejects.toThrow(/row-level security/);
    expect(await db.as(db.owner, "select number from public.invoices")).toEqual([{ number: "FIN-1" }]);
  });

  it("rejects finance in saved sections", async () => {
    const limited = "limited-finance@example.test";
    await db.admin("insert into auth.users(id,email) values ($1,$2)", [crypto.randomUUID(), limited]);
    await expect(db.as(db.owner, save, [limited, "editor", ["finance"]])).rejects.toThrow(/Invalid hub sections/);
    await expect(db.as(db.owner, save, [limited, "editor", ["tasks", "finance"]])).rejects.toThrow(/Invalid hub sections/);
  });

  it("keeps finance out of achievement functions", async () => {
    const totals = await db.as<{ metric: string }>(editor, "select * from public.hub_achievement_totals()");
    expect(totals.length).toBeGreaterThan(0);
    expect(totals.map(row => row.metric)).not.toContain("payments");
    const progress = await db.as<{ metric: string }>(editor, "select * from public.hub_monthly_achievement_progress('2026-12-01')");
    expect(progress.length).toBeGreaterThan(0);
    expect(progress.map(row => row.metric)).not.toContain("finance");
    await expect(db.as(editor, "select public.hub_set_achievement_target('2026-12-01','finance',5)")).rejects.toThrow(/row-level security/);
    expect(await db.as(db.owner, "select total from public.hub_achievement_totals() where metric = 'payments'")).toEqual([{ total: 1 }]);
  });

  it("lets contributors read wins but not change them", async () => {
    const [win] = await db.as<{ id: string }>(db.owner,
      "insert into public.hub_wins(title, achieved_on) values ('Big win', '2026-12-08') returning id");
    expect(await db.as(contributor, "select title from public.hub_wins")).toEqual([{ title: "Big win" }]);
    await expect(db.as(contributor, "insert into public.hub_wins(title, achieved_on) values ('Forbidden', '2026-12-08')"))
      .rejects.toThrow(/row-level security/);
    expect(await db.as(contributor, "update public.hub_wins set title = 'Changed' where id = $1 returning id", [win.id])).toEqual([]);
    expect(await db.as(contributor, "delete from public.hub_wins where id = $1 returning id", [win.id])).toEqual([]);

    await db.as(db.owner, "insert into public.tasks(title, assigned_to) values ('Mine', $1), ('Not mine', null)", [contributor]);
    expect(await db.as(contributor, "select title from public.tasks")).toEqual([{ title: "Mine" }]);
    expect(await db.as(db.owner, "select title from public.hub_wins")).toEqual([{ title: "Big win" }]);
  });
});

describe("applying and reverting the migration", () => {
  let db: Db;
  let nullEditor: string;
  let financeEditor: string;
  let admin: string;
  let contributor: string;
  const members = "select user_id, role, active, sections from public.hub_team_members order by user_id";

  beforeAll(async () => {
    // Stop before the migration so the members look like the ones already deployed.
    db = await createDb({ skip: [FINANCE] });
    await addClient(db);
    nullEditor = await addMember(db, "old-null", "editor", null);
    financeEditor = await addMember(db, "old-finance", "editor", ["finance", "tasks"]);
    admin = await addMember(db, "old-admin", "admin", null);
    contributor = await addMember(db, "old-contributor", "contributor", ["tasks"]);
  });
  afterAll(() => db?.close());

  it("converts existing members when the migration applies", async () => {
    expect(await db.as(financeEditor, "select number from public.invoices")).toEqual([{ number: "FIN-1" }]);
    const before = await db.admin<{ user_id: string; sections: string[] | null }>(members);
    await db.pg.exec(migration(FINANCE));
    const after = await db.admin<{ user_id: string; sections: string[] | null }>(members);
    const sectionsOf = (rows: typeof after, id: string) => rows.find(row => row.user_id === id)?.sections;

    expect(sectionsOf(after, nullEditor)).toEqual(converted);
    expect(sectionsOf(after, financeEditor)).toEqual(["tasks"]);
    for (const id of [admin, contributor]) expect(sectionsOf(after, id)).toEqual(sectionsOf(before, id));
    expect(after.map(row => [row.user_id, row.role, row.active])).toEqual(before.map(row => [row.user_id, row.role, row.active]));

    expect(await db.as(financeEditor, "select * from public.invoices")).toEqual([]);
    expect(await db.as(db.owner, "select number from public.invoices")).toEqual([{ number: "FIN-1" }]);
    const [adminAccess] = await db.as<{ allowed: boolean }>(admin, "select public.hub_has_section('finance') as allowed");
    expect(adminAccess.allowed).toBe(true);
  });
});

describe("rolling the migration back", () => {
  let db: Db;
  let nullEditor: string;
  let postMigrationNull: string;
  let financeEditor: string;

  beforeAll(async () => {
    db = await createDb({ skip: [FINANCE] });
    await addClient(db);
    nullEditor = await addMember(db, "old-null", "editor", null);
    financeEditor = await addMember(db, "old-finance", "editor", ["finance", "tasks"]);
    await db.pg.exec(migration(FINANCE));
    // After the migration a null editor still means "every section except finance".
    postMigrationNull = await addMember(db, "new-null", "editor", null);
  });
  afterAll(() => db?.close());

  it("rolls back prior code without widening access", async () => {
    await db.pg.exec(migration(FINANCE_ROLLBACK));
    for (const table of ["invoices", "payments"]) {
      for (const id of [nullEditor, financeEditor, postMigrationNull]) {
        expect(await db.as(id, `select * from public.${table}`)).toEqual([]);
      }
    }
    for (const id of [nullEditor, postMigrationNull]) {
      const [{ sections }] = await db.as<{ sections: string[] }>(db.owner, "select sections from public.hub_team_list() where user_id = $1", [id]);
      expect(sections).toEqual(converted);
    }
    await expect(db.as(nullEditor, "select public.hub_save_member('old-null@example.test','Teammate','','','editor',true,'{finance}'::text[])"))
      .rejects.toThrow(/Only admins/);
    await db.as(db.owner, save, ["old-null@example.test", "editor", ["finance"]]);
    expect(await db.as(nullEditor, "select number from public.invoices")).toEqual([{ number: "FIN-1" }]);
  });
});
