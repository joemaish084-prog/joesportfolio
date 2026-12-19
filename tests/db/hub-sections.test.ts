import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, migration, type Db } from "./harness";

let db: Db;
let editor: string;
let client: string;
const save = "select public.hub_save_member('limited@example.test','Limited','','','editor',true,$1::text[])";

beforeAll(async () => {
  db = await createDb();
  editor = crypto.randomUUID();
  await db.admin("insert into auth.users(id,email) values($1,'limited@example.test')", [editor]);
  await db.as(db.owner, save, [["tasks"]]);
  const [row] = await db.as<{ id: string }>(db.owner, "insert into public.clients(name,email,monthly_fee) values('Private client','contact@example.test',50000) returning id");
  client = row.id;
  await db.as(db.owner, "insert into public.tasks(title,client_id) values('Task with client',$1)", [client]);
  await db.as(db.owner, "insert into public.invoices(client_id,number,amount) values($1,'PERM-1',1000)", [client]);
  await db.admin("grant select,insert on storage.objects to authenticated");
  await db.admin("insert into storage.objects(bucket_id,name) values('hub-documents','private.pdf')");
});
afterAll(() => db?.close());

describe("allocated Hub sections", () => {
  it("allows assigned sections and denies reads and writes outside them", async () => {
    expect(await db.as(editor, "select title from public.tasks")).toEqual([{ title: "Task with client" }]);
    await db.as(editor, "insert into public.tasks(title) values('Allowed task')");
    for (const table of ["clients", "invoices", "payments", "expenses", "leads", "reports", "work_log", "documents", "onboarding_items", "hub_settings"]) {
      expect(await db.as(editor, `select * from public.${table}`)).toEqual([]);
    }
    await expect(db.as(editor, "insert into public.leads(name) values('Forbidden')")).rejects.toThrow(/row-level security/);
    await expect(db.as(editor, "insert into public.invoices(client_id,number,amount) values($1,'FORBIDDEN',100)", [client])).rejects.toThrow(/row-level security/);
    expect(await db.as(editor, "update public.invoices set amount=1 returning id")).toEqual([]);
    expect(await db.as(editor, "select * from storage.objects")).toEqual([]);
    await expect(db.as(editor, "insert into storage.objects(bucket_id,name) values('hub-documents','denied.pdf')")).rejects.toThrow(/row-level security/);
  });

  it("returns only client names for related work without exposing client records", async () => {
    const directory = await db.as(editor, "select * from public.hub_client_directory()");
    expect(directory).toContainEqual({ id: client, name: "Private client", archived_at: null });
    expect(directory.every(row => Object.keys(row).sort().join(",") === "archived_at,id,name")).toBe(true);
    expect(await db.as(editor, "select * from public.clients")).toEqual([]);
    await expect(db.as("anon", "select * from public.hub_client_directory()")).rejects.toThrow(/permission denied/);
  });

  it("protects section administration and preserves restrictions through legacy profile/member updates", async () => {
    await expect(db.as(editor, save, [["finance"]])).rejects.toThrow(/Only admins/);
    await expect(db.as(editor, "update public.hub_team_members set sections=null where user_id=$1", [editor])).rejects.toThrow(/permission denied/);
    await db.as(editor, "select public.hub_save_profile('Updated','','')");
    await db.as(db.owner, "select public.hub_save_member('limited@example.test','Updated','','','editor',true)");
    expect((await db.as<{ access: unknown }>(editor, "select public.hub_my_access() as access"))[0].access).toMatchObject({ sections: ["tasks"] });
    expect(await db.as(editor, "select * from public.invoices")).toEqual([]);
    await expect(db.as(db.owner, save, [["invalid"]])).rejects.toThrow(/Invalid hub sections/);
    await expect(db.as(db.owner, save, [[null]])).rejects.toThrow(/Invalid hub sections/);
  });

  it("changes access immediately and keeps admins fully authorized", async () => {
    await expect(db.as(db.owner, save, [["finance"]])).rejects.toThrow(/Invalid hub sections/);
    await db.as(db.owner, save, [["reports"]]);
    expect(await db.as(editor, "select * from public.tasks")).toEqual([]);
    expect(await db.as(editor, "select * from public.invoices")).toEqual([]);
    await expect(db.as(editor, "insert into public.payments(client_id,amount) values($1,20)", [client])).rejects.toThrow(/row-level security/);
    expect(await db.as(editor, "select * from public.clients")).toEqual([]);
    const [member] = await db.as<{ sections: string[] }>(db.owner, "select sections from public.hub_team_list() where user_id=$1", [editor]);
    expect(member.sections).toEqual(["reports"]);
    expect((await db.as(db.owner, "select * from public.invoices")).length).toBe(1);
    expect((await db.as(db.owner, "select * from public.clients where id=$1", [client])).length).toBe(1);
    await db.as(db.owner, save, [[]]);
    expect(await db.as(editor, "select * from public.hub_client_directory()")).toEqual([]);
    expect(await db.as(editor, "select * from public.invoices")).toEqual([]);
  });

  it("allows Clients edits without requiring Onboarding or other sections", async () => {
    await db.as(db.owner, save, [["clients"]]);
    await db.as(editor, "insert into public.clients(name) values('New client')");
    expect(await db.as(editor, "select * from public.onboarding_items")).toEqual([]);
    expect(await db.as(editor, "select * from public.leads")).toEqual([]);
    await db.as(db.owner, save, [["documents"]]);
    expect(await db.as(editor, "select name from storage.objects")).toEqual([{ name: "private.pdf" }]);
    await db.as(db.owner, save, [["reports"]]);
    await db.as(db.owner, "insert into public.client_kpis(client_id,name,unit) values($1,'Enquiries','number')", [client]);
    expect(await db.as(editor, "select name from public.client_kpis where client_id=$1", [client])).toEqual([{ name: "Enquiries" }]);
    expect(await db.as(editor, "update public.client_kpis set name='Changed' where client_id=$1 returning id", [client])).toEqual([]);
    expect(await db.as(editor, "delete from public.client_kpis where client_id=$1 returning id", [client])).toEqual([]);
  });

  it("rolls back without widening restricted editors' access", async () => {
    await db.pg.exec(migration("20261216000000_hub_push.rollback.sql"));
    await db.pg.exec(migration("20261209000000_hub_finance_admin_only.rollback.sql"));
    await db.pg.exec(migration("20261208010000_hub_achievement_targets.rollback.sql"));
    await db.pg.exec(migration("20261208000000_hub_achievements.rollback.sql"));
    await db.pg.exec(migration("20261202010000_hub_section_access.rollback.sql"));
    expect(await db.as(editor, "select * from public.clients")).toEqual([]);
    expect((await db.as(db.owner, "select * from public.clients where name='New client'")).length).toBe(1);
    await db.as(db.owner, "select public.hub_save_member('limited@example.test','Updated','','','editor',true)");
    expect((await db.as(editor, "select * from public.clients where name='New client'")).length).toBe(1);
  });
});
