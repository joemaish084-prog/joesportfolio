import { afterAll, beforeAll, expect, it } from "vitest";
import { createDb, migration, type Db } from "./harness";

const vapid = "v".repeat(87);
const categories = ["task_due", "task_overdue", "task_assigned", "meeting", "invoice_due", "invoice_outstanding", "briefing"];
let db: Db;
let contributor: string;
let limitedEditor: string;
let outsider: string;

async function addDevice(user: string) {
  await db.as("service_role", "insert into public.hub_push_preferences values ($1,$2)", [user, categories]);
  await db.as("service_role", `insert into public.hub_push_subscriptions (user_id, endpoint, p256dh, auth_key, vapid_key)
    values ($1, $2, $3, $4, $5)`, [user, `https://fcm.googleapis.com/fcm/send/${user}`, "p".repeat(87), "a".repeat(22), vapid]);
}

beforeAll(async () => {
  db = await createDb();
  contributor = await db.addUser("viewer");
  limitedEditor = await db.addUser("viewer");
  outsider = await db.addUser("viewer");
  await db.admin("insert into public.hub_team_members(user_id, role, sections) values ($1,'contributor',null),($2,'editor',array['calendar'])", [contributor, limitedEditor]);
  for (const user of [db.owner, contributor, limitedEditor, outsider]) await addDevice(user);
});

afterAll(async () => { await db?.close(); });

it("keeps subscriptions and dispatch private even from Hub admins", async () => {
  for (const who of ["anon", db.owner, contributor]) {
    await expect(db.as(who, "select * from public.hub_push_subscriptions")).rejects.toThrow(/permission denied/);
    await expect(db.as(who, "update public.hub_push_preferences set categories = '{}'::text[]")).rejects.toThrow(/permission denied/);
    await expect(db.as(who, "select * from public.hub_push_candidates(now(), $1)", [vapid])).rejects.toThrow(/permission denied/);
  }
});

it("limits reminders to current assignees and finance admins, and excludes disabled or resolved reminders", async () => {
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const [{ id: task }] = await db.as<{ id: string }>(db.owner, "insert into public.tasks(title, assigned_to, due_date) values ('Assigned', $1, $2) returning id", [contributor, day]);
  const [{ id: client }] = await db.as<{ id: string }>(db.owner, "insert into public.clients(name) values ('Test client') returning id");
  const [{ id: invoice }] = await db.as<{ id: string }>(db.owner, "insert into public.invoices(client_id,number,amount,status,due_date) values ($1,'PUSH-1',100,'sent',$2) returning id", [client, day]);
  const candidates = () => db.as<{ subscription_id: string; user_id: string; category: string; event_key: string }>("service_role",
    "select * from public.hub_push_candidates(now(), $1) order by category", [vapid]);

  const first = (await candidates()).filter((row) => row.category !== "briefing");
  expect(first.map(({ user_id, category }) => ({ user_id, category }))).toEqual([
    { user_id: db.owner, category: "invoice_due" },
    { user_id: contributor, category: "task_assigned" },
    { user_id: contributor, category: "task_due" },
  ]);
  const assignment = first.find(({ category }) => category === "task_assigned")!;
  const claim = (event: typeof assignment) => db.as("service_role", "select public.hub_push_claim($1,$2,$3,$4,$5) as claimed",
    [event.subscription_id, event.user_id, event.event_key, event.category, vapid]);
  expect(await claim(assignment)).toEqual([{ claimed: true }]);
  expect(await claim(assignment)).toEqual([{ claimed: false }]);
  expect(await candidates()).not.toContainEqual(assignment);

  await db.as(db.owner, "update public.tasks set assigned_to = null where id = $1", [task]);
  await db.as(db.owner, "insert into public.payments(client_id,invoice_id,amount) values ($1,$2,100)", [client, invoice]);
  expect(await claim(first.find(({ category }) => category === "task_due")!)).toEqual([{ claimed: false }]);
  expect(await claim(first.find(({ category }) => category === "invoice_due")!)).toEqual([{ claimed: false }]);
  await db.as("service_role", "update public.hub_push_preferences set categories = '{}' where user_id = $1", [db.owner]);
  await db.admin("update public.hub_team_members set active = false where user_id = $1", [contributor]);
  expect((await candidates()).filter((row) => row.category !== "briefing")).toEqual([]);
  expect(await db.as("service_role", "select user_id, calendar, finance from public.hub_push_targets where user_id = any($1::uuid[])", [[limitedEditor, contributor, outsider]])).toEqual([
    { user_id: limitedEditor, calendar: true, finance: false },
  ]);
});

it("rolls back push objects while preserving Hub records", async () => {
  await db.pg.exec(migration("20261216000000_hub_push.rollback.sql"));
  expect(await db.as(db.owner, "select title from public.tasks")).toEqual([{ title: "Assigned" }]);
  expect(await db.as(db.owner, "select number from public.invoices")).toEqual([{ number: "PUSH-1" }]);
});
