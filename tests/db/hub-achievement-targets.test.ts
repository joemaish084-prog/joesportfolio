import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, migration, type Db } from "./harness";

let db: Db;
let editor: string;
let limited: string;
let denied: string;
let contributor: string;
let crmOnly: string;
let client: string;
let currentMonth: string;
const month = "2025-12-01";
const progress = "select * from public.hub_monthly_achievement_progress($1) order by metric";
const save = "select public.hub_set_achievement_target($1, $2, $3)";
type ProgressRow = { metric: string; total: number; target: number | null };

async function addMember(name: string, role: "editor" | "contributor", sections: string[] | null) {
  const id = crypto.randomUUID();
  const email = `${name}@example.test`;
  await db.admin("insert into auth.users(id,email) values ($1,$2)", [id, email]);
  await db.as(db.owner, "select public.hub_save_member($1,'Teammate','','',$2,true,$3::text[])", [email, role, sections]);
  return id;
}

beforeAll(async () => {
  db = await createDb();
  // Preserve an example of each status from before dates were tracked.
  await db.pg.exec(migration("20261208010000_hub_achievement_targets.rollback.sql"));
  await db.as(db.owner, "insert into public.leads(name, stage) values ('Old deal', 'won')");
  await db.as(db.owner, "insert into public.documents(title,status,storage_path,file_name) values ('Old agreement','signed','old.pdf','old.pdf')");
  await db.pg.exec(migration("20261208010000_hub_achievement_targets.sql"));
  [{ month: currentMonth }] = await db.admin<{ month: string }>(
    "select to_char(now() at time zone 'Africa/Nairobi', 'YYYY-MM-01') as month",
  );
  editor = await addMember("target-editor", "editor", null);
  limited = await addMember("target-limited", "editor", ["achievements", "tasks"]);
  denied = await addMember("target-denied", "editor", ["tasks"]);
  contributor = await addMember("target-contributor", "contributor", ["tasks"]);
  crmOnly = await db.addUser("viewer");
  [{ id: client }] = await db.as<{ id: string }>(db.owner, "insert into public.clients(name) values('Target client') returning id");
});
afterAll(() => db?.close());

describe("monthly achievement targets", () => {
  it("counts dated activity within the Nairobi calendar month without leaking hidden sections", async () => {
    await db.as(db.owner, "insert into public.tasks(title, status) values ('Done', 'done'), ('Open', 'todo')");
    await db.as(db.owner, "update public.tasks set completed_at = '2025-11-30 21:00Z' where title = 'Done'");
    await db.as(db.owner, `insert into public.onboarding_items(client_id,title,is_done,done_at) values
      ($1,'Previous',true,'2025-11-30 20:59:59Z'), ($1,'This month',true,'2025-11-30 21:00Z'),
      ($1,'Next',true,'2025-12-31 21:00Z')`, [client]);
    await db.as(db.owner, `insert into public.reports(client_id,title,period_start,period_end,created_at)
      values ($1, 'Report', '2025-11-01', '2025-11-30', '2025-12-31 20:59:59Z')`, [client]);
    await db.as(db.owner, "insert into public.payments(client_id,amount,paid_on) values ($1,100,'2025-12-31'), ($1,100,'2026-01-01')", [client]);
    await db.as(db.owner, "insert into public.hub_wins(title,achieved_on) values ('A win','2025-12-08')");

    // Finance is admin-only, so the all-sections editor sees no finance metric.
    expect(await db.as(editor, progress, [month])).toEqual([
      { metric: "achievements", total: 1, target: null }, { metric: "documents", total: 0, target: null },
      { metric: "onboarding", total: 1, target: null },
      { metric: "pipeline", total: 0, target: null }, { metric: "reports", total: 1, target: null },
      { metric: "tasks", total: 1, target: null },
    ]);
    expect(await db.as(limited, progress, [month])).toEqual([
      { metric: "achievements", total: 1, target: null }, { metric: "tasks", total: 1, target: null },
    ]);
    for (const user of [denied, contributor, crmOnly]) expect(await db.as(user, progress, [month])).toEqual([]);
    await expect(db.as("anon", progress, [month])).rejects.toThrow(/permission denied/);
  });

  it("sets, adjusts and removes the same shared target with source-specific permissions", async () => {
    await db.as(limited, save, [month, "tasks", 3]);
    await db.as(editor, save, [month, "tasks", 4]);
    await db.as(db.owner, save, [month, "finance", 10]);
    expect(await db.as(limited, "select metric, target from public.hub_achievement_targets")).toEqual([{ metric: "tasks", target: 4 }]);
    expect(await db.as(editor, "select metric, target from public.hub_achievement_targets order by metric")).toEqual([
      { metric: "tasks", target: 4 },
    ]);
    expect(await db.as(db.owner, "select target from public.hub_achievement_targets where metric = 'finance'")).toEqual([{ target: 10 }]);
    await expect(db.as(editor, save, [month, "finance", 5])).rejects.toThrow(/row-level security/);
    const data = await db.as<ProgressRow>(limited, progress, [month]);
    expect(data.find(({ metric }) => metric === "tasks")).toEqual({ metric: "tasks", total: 1, target: 4 });
    await expect(db.as(limited, save, [month, "finance", 5])).rejects.toThrow(/row-level security/);
    await expect(db.as(limited, save, [month, "finance", null])).rejects.toThrow(/no longer available/);
    for (const user of [denied, contributor, crmOnly]) {
      await expect(db.as(user, save, [month, "tasks", 3])).rejects.toThrow(/row-level security/);
    }
    await expect(db.as("anon", save, [month, "tasks", 3])).rejects.toThrow(/permission denied/);
    await expect(db.as(editor, save, [month, "tasks", 0])).rejects.toThrow(/check constraint/);
    await expect(db.as(editor, save, ["2025-12-02", "tasks", 5])).rejects.toThrow(/check constraint/);
    await db.as(limited, save, [month, "tasks", null]);
    expect((await db.as<ProgressRow>(limited, progress, [month])).find(({ metric }) => metric === "tasks"))
      .toEqual({ metric: "tasks", total: 1, target: null });
  });

  it("counts new deal wins and signatures while ignoring edits and undated legacy statuses", async () => {
    await db.as(db.owner, "update public.leads set notes = 'Edited' where name = 'Old deal'");
    await db.as(db.owner, "update public.documents set notes = 'Edited' where title = 'Old agreement'");
    await db.as(db.owner, "insert into public.leads(name,stage) values ('New deal','proposal')");
    await db.as(db.owner, "update public.leads set stage = 'won' where name = 'New deal'");
    await db.as(db.owner, `insert into public.documents(title,status,storage_path,file_name,is_template) values
      ('New agreement','signed','new.pdf','new.pdf',false), ('Template','signed','template.pdf','template.pdf',true)`);
    await db.as(db.owner, "update public.documents set signed_at = '2020-01-01', notes = 'Updated' where title = 'New agreement'");
    const dated = (await db.as<ProgressRow>(db.owner, progress, [currentMonth])).filter(({ metric }) => metric === "pipeline" || metric === "documents");
    expect(dated).toEqual([{ metric: "documents", total: 1, target: null }, { metric: "pipeline", total: 1, target: null }]);
    await db.as(db.owner, "update public.leads set stage = 'lost' where name = 'New deal'");
    await db.as(db.owner, "update public.documents set status = 'draft' where title = 'New agreement'");
    const corrected = (await db.as<ProgressRow>(db.owner, progress, [currentMonth])).filter(({ metric }) => metric === "pipeline" || metric === "documents");
    expect(corrected).toEqual([{ metric: "documents", total: 0, target: null }, { metric: "pipeline", total: 0, target: null }]);
  });
});
