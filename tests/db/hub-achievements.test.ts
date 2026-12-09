import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, migration, type Db } from "./harness";

let db: Db;
let editor: string;
let limited: string;
let contributor: string;
let crmOnly: string;
let withoutAchievements: string;
let task: string;

const totals = "select * from public.hub_achievement_totals() order by metric";
const addWin = "insert into public.hub_wins(title, achieved_on, credit) values ($1, '2026-12-08', 'Delivery team') returning id, created_by";

async function addMember(email: string, role: "editor" | "contributor", sections: string[] | null) {
  const id = crypto.randomUUID();
  await db.admin("insert into auth.users(id,email) values ($1,$2)", [id, email]);
  await db.as(db.owner, "select public.hub_save_member($1,'Teammate','','',$2,true,$3::text[])", [email, role, sections]);
  return id;
}

beforeAll(async () => {
  db = await createDb();
  editor = await addMember("win-editor@example.test", "editor", null);
  limited = await addMember("win-limited@example.test", "editor", ["tasks", "achievements"]);
  withoutAchievements = await addMember("win-denied@example.test", "editor", ["tasks"]);
  contributor = await addMember("win-contributor@example.test", "contributor", ["tasks"]);
  crmOnly = await db.addUser("viewer");

  const [{ id: client }] = await db.as<{ id: string }>(db.owner, "insert into public.clients(name) values ('Client') returning id");
  const [{ id }] = await db.as<{ id: string }>(db.owner,
    "insert into public.tasks(title, status, assigned_to) values ('Assigned', 'done', $1) returning id", [contributor]);
  task = id;
  await db.as(db.owner, "insert into public.tasks(title, status, archived_at) values ('Archived', 'done', now()), ('Open', 'todo', null)");
  await db.as(db.owner, "insert into public.onboarding_items(client_id, title, is_done) values ($1, 'Done', true), ($1, 'Open', false)", [client]);
  await db.as(db.owner, "insert into public.leads(name, stage) values ('Won', 'won'), ('Trial', 'trial')");
  await db.as(db.owner, `insert into public.documents(title, status, is_template, storage_path, file_name) values
    ('Signed', 'signed', false, 'signed.pdf', 'signed.pdf'),
    ('Template', 'signed', true, 'template.pdf', 'template.pdf'),
    ('Draft', 'draft', false, 'draft.pdf', 'draft.pdf')`);
  await db.as(db.owner, "insert into public.reports(client_id, title, period_start, period_end) values ($1, 'Monthly report', '2026-11-01', '2026-11-30')", [client]);
  await db.as(db.owner, "insert into public.payments(client_id, amount) values ($1, 100)", [client]);
});
afterAll(() => db?.close());

describe("Hub achievements", () => {
  it("counts existing records and applies source permissions to each metric", async () => {
    expect(await db.as(db.owner, totals)).toEqual([
      { metric: "deals", total: 1 }, { metric: "documents", total: 1 }, { metric: "onboarding", total: 1 },
      { metric: "payments", total: 1 }, { metric: "reports", total: 1 }, { metric: "tasks", total: 2 },
    ]);
    // Finance is admin-only, so even an all-sections editor does not see the payments count.
    expect(await db.as(editor, totals)).toEqual((await db.as<{ metric: string }>(db.owner, totals)).filter(row => row.metric !== "payments"));
    expect(await db.as(limited, totals)).toEqual([{ metric: "tasks", total: 2 }]);
    expect(await db.as(contributor, totals)).toEqual([{ metric: "tasks", total: 1 }]);
    expect(await db.as(withoutAchievements, totals)).toEqual([]);
    expect(await db.as(crmOnly, totals)).toEqual([]);
    await expect(db.as("anon", totals)).rejects.toThrow(/permission denied/);
  });

  it("updates totals when a task is reopened and completed again", async () => {
    await db.as(contributor, "select public.hub_update_task_progress($1,'in_progress','{}')", [task]);
    expect(await db.as(contributor, totals)).toEqual([{ metric: "tasks", total: 0 }]);
    await db.as(contributor, "select public.hub_update_task_progress($1,'done','{}')", [task]);
    expect(await db.as(contributor, totals)).toEqual([{ metric: "tasks", total: 1 }]);
  });

  it("allows shared wins while restricting changes to the author and admins", async () => {
    const [win] = await db.as<{ id: string; created_by: string }>(editor, addWin, ["Campaign launched"]);
    expect(win.created_by).toBe(editor);
    expect(await db.as(limited, "select title, credit from public.hub_wins")).toEqual([
      { title: "Campaign launched", credit: "Delivery team" },
    ]);
    // Contributors read the shared feed but cannot log wins.
    expect(await db.as(contributor, "select title from public.hub_wins")).toEqual([{ title: "Campaign launched" }]);
    for (const denied of [crmOnly, withoutAchievements]) expect(await db.as(denied, "select id from public.hub_wins")).toEqual([]);
    for (const denied of [contributor, crmOnly, withoutAchievements]) {
      await expect(db.as(denied, addWin, ["Forbidden"])).rejects.toThrow(/row-level security/);
    }
    await expect(db.as("anon", "select id from public.hub_wins")).rejects.toThrow(/permission denied/);
    expect(await db.as(limited, "update public.hub_wins set title = 'Changed' where id = $1 returning id", [win.id])).toEqual([]);
    expect(await db.as(limited, "delete from public.hub_wins where id = $1 returning id", [win.id])).toEqual([]);
    await expect(db.as(editor, "update public.hub_wins set created_by = $1 where id = $2", [limited, win.id])).rejects.toThrow(/permission denied/);
    await expect(db.as(editor, addWin, ["   "])).rejects.toThrow(/check constraint/);
    expect(await db.as(editor, "update public.hub_wins set note = 'New campaign live' where id = $1 returning note", [win.id])).toEqual([
      { note: "New campaign live" },
    ]);
    expect(await db.as(db.owner, "update public.hub_wins set credit = 'Campaign team' where id = $1 returning credit", [win.id])).toEqual([
      { credit: "Campaign team" },
    ]);
    expect(await db.as(db.owner, "delete from public.hub_wins where id = $1 returning id", [win.id])).toEqual([{ id: win.id }]);
  });

  it("rolls back the section without widening existing permissions", async () => {
    await db.pg.exec(migration("20261209000000_hub_finance_admin_only.rollback.sql"));
    await db.pg.exec(migration("20261208010000_hub_achievement_targets.rollback.sql"));
    await db.pg.exec(migration("20261208000000_hub_achievements.rollback.sql"));
    expect(await db.as(limited, "select public.hub_my_access()->'sections' as sections")).toEqual([{ sections: ["tasks"] }]);
    expect(await db.as(contributor, "select public.hub_has_section('achievements') as allowed")).toEqual([{ allowed: false }]);
    expect(await db.as(limited, "select id from public.payments")).toEqual([]);
  });
});
