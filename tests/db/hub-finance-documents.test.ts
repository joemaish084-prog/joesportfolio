import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, migration, type Db } from "./harness";

const MIGRATION = "20261209010000_hub_finance_documents_admin_only.sql";
const ROLLBACK = "20261209010000_hub_finance_documents_admin_only.rollback.sql";
const save = "select public.hub_save_member($1,'Teammate','','',$2,true,$3::text[])";

async function addMember(db: Db, name: string, role: "admin" | "editor" | "contributor", sections: string[] | null) {
  const id = crypto.randomUUID();
  const email = `${name}@example.test`;
  await db.admin("insert into auth.users(id,email) values ($1,$2)", [id, email]);
  await db.as(db.owner, save, [email, role, sections]);
  return id;
}

type Seed = { client: string; editor: string; contributor: string; admin: string; portal: string };

// One document of every kind the lockdown cares about, each with a matching file.
async function seed(db: Db): Promise<Seed> {
  const [{ id: client }] = await db.admin<{ id: string }>("insert into public.clients(name) values ('Docs client') returning id");
  const editor = await addMember(db, "docs-editor", "editor", ["documents"]);
  const contributor = await addMember(db, "docs-contributor", "contributor", ["tasks"]);
  const admin = await addMember(db, "docs-admin", "admin", null);
  const portal = crypto.randomUUID();
  await db.admin("insert into auth.users(id,email) values ($1,'docs-portal@example.test')", [portal]);
  await db.admin("insert into public.client_users(client_id, user_id, email) values ($2,$1,'docs-portal@example.test')", [portal, client]);

  const doc = async (title: string, kind: string, visible = false) => {
    const [{ id }] = await db.admin<{ id: string }>(
      `insert into public.documents(client_id, title, kind, storage_path, file_name, client_visible)
       values ($1, $2, $3, $4, $4, $5) returning id`,
      [client, title, kind, `${title}.pdf`, visible],
    );
    await db.admin("insert into storage.objects(bucket_id,name) values ('hub-documents',$1)", [`${title}.pdf`]);
    return id;
  };
  await doc("contract", "contract");
  await doc("proposal", "proposal");
  await doc("quote", "quotation");
  await doc("invoice-kind", "invoice");
  await doc("receipt-kind", "receipt");
  const viaInvoice = await doc("via-invoice", "other");
  const viaExpense = await doc("via-expense", "other");
  const sentInvoice = await doc("sent-invoice", "invoice");

  await db.admin("insert into public.invoices(client_id,number,amount,document_id) values ($1,'DOC-1',100,$2)", [client, viaInvoice]);
  await db.admin("insert into public.expenses(description,amount,receipt_document_id) values ('Tool',20,$1)", [viaExpense]);
  await db.admin("insert into public.invoices(client_id,number,amount,status,document_id) values ($1,'DOC-2',100,'sent',$2)", [client, sentInvoice]);

  await db.admin("grant select,insert,update,delete on storage.objects to authenticated");
  return { client, editor, contributor, admin, portal };
}

const FINANCE_TITLES = ["invoice-kind", "receipt-kind", "sent-invoice", "via-expense", "via-invoice"];
const OTHER_TITLES = ["contract", "proposal", "quote"];

const titles = (rows: { title: string }[]) => rows.map(r => r.title).sort();
const names = (rows: { name: string }[]) => rows.map(r => r.name.replace(/\.pdf$/, "")).sort();

describe("finance documents are admin-only", () => {
  let db: Db;
  let s: Seed;

  beforeAll(async () => {
    db = await createDb();
    s = await seed(db);
  });
  afterAll(() => db?.close());

  it("hides invoice, receipt and finance-linked documents from editors with Documents access", async () => {
    expect(titles(await db.as(s.editor, "select title from public.documents"))).toEqual(OTHER_TITLES);
    for (const title of FINANCE_TITLES) {
      expect(await db.as(s.editor, "select id from public.documents where title = $1", [title])).toEqual([]);
    }
  });

  it("lets admins read every document", async () => {
    expect(titles(await db.as(db.owner, "select title from public.documents"))).toEqual([...OTHER_TITLES, ...FINANCE_TITLES].sort());
    expect(titles(await db.as(s.admin, "select title from public.documents"))).toEqual([...OTHER_TITLES, ...FINANCE_TITLES].sort());
  });

  it("denies editors changing a finance document", async () => {
    for (const title of FINANCE_TITLES) {
      expect(await db.as(s.editor, "update public.documents set notes = 'x' where title = $1 returning id", [title])).toEqual([]);
      expect(await db.as(s.editor, "delete from public.documents where title = $1 returning id", [title])).toEqual([]);
    }
    expect(await db.admin("select id from public.documents where notes = 'x'")).toEqual([]);
    expect(await db.admin("select id from public.documents where title = any($1)", [FINANCE_TITLES])).toHaveLength(FINANCE_TITLES.length);
  });

  it("denies editors creating invoice or receipt documents, or turning a document into one", async () => {
    for (const kind of ["invoice", "receipt"]) {
      await expect(db.as(s.editor,
        `insert into public.documents(client_id,title,kind,storage_path,file_name) values ($1,'new ${kind}','${kind}','new-${kind}.pdf','f.pdf')`,
        [s.client])).rejects.toThrow(/row-level security/);
      await expect(db.as(s.editor, "update public.documents set kind = $1 where title = 'contract'", [kind]))
        .rejects.toThrow(/row-level security/);
    }
    expect(await db.admin("select kind from public.documents where title = 'contract'")).toEqual([{ kind: "contract" }]);
  });

  it("still lets editors manage contracts, proposals and other kinds", async () => {
    await db.as(s.editor,
      "insert into public.documents(client_id,title,kind,storage_path,file_name) values ($1,'new contract','contract','new-contract.pdf','f.pdf')",
      [s.client]);
    expect(await db.as(s.editor, "update public.documents set notes = 'ok' where title = 'contract' returning id")).toHaveLength(1);
    expect(await db.as(s.editor, "select title from public.documents where title = 'new contract'")).toEqual([{ title: "new contract" }]);
    await db.admin("delete from public.documents where title = 'new contract'");
    await db.admin("delete from storage.objects where name = 'new-contract.pdf'");
  });

  it("denies contributors every document", async () => {
    expect(await db.as(s.contributor, "select title from public.documents")).toEqual([]);
    expect(await db.as(s.contributor, "select name from storage.objects")).toEqual([]);
  });

  it("hides finance files from editors but still serves their other files", async () => {
    expect(names(await db.as(s.editor, "select name from storage.objects"))).toEqual(OTHER_TITLES);
    for (const title of FINANCE_TITLES) {
      expect(await db.as(s.editor, "select name from storage.objects where name = $1", [`${title}.pdf`])).toEqual([]);
    }
  });

  it("lets admins read every file", async () => {
    expect(names(await db.as(s.admin, "select name from storage.objects"))).toEqual([...OTHER_TITLES, ...FINANCE_TITLES].sort());
    expect(names(await db.as(db.owner, "select name from storage.objects"))).toEqual([...OTHER_TITLES, ...FINANCE_TITLES].sort());
  });

  it("denies editors changing or removing a finance file", async () => {
    for (const title of FINANCE_TITLES) {
      expect(await db.as(s.editor, "update storage.objects set name = name where name = $1 returning id", [`${title}.pdf`])).toEqual([]);
      expect(await db.as(s.editor, "delete from storage.objects where name = $1 returning id", [`${title}.pdf`])).toEqual([]);
    }
    expect(await db.admin("select id from storage.objects")).toHaveLength(OTHER_TITLES.length + FINANCE_TITLES.length);
    await expect(db.as(s.editor, "insert into storage.objects(bucket_id,name) values ('hub-documents','invoice-kind.pdf')"))
      .rejects.toThrow(/row-level security/);
  });

  it("does not touch other buckets", async () => {
    await db.admin("insert into storage.objects(bucket_id,name) values ('other-bucket','invoice-kind.pdf')");
    expect(await db.as(s.editor, "select bucket_id from storage.objects where bucket_id = 'other-bucket'")).toEqual([]);
    expect(await db.admin("select 1 from storage.objects where bucket_id = 'other-bucket'")).toHaveLength(1);
    await db.admin("delete from storage.objects where bucket_id = 'other-bucket'");
  });

  it("keeps the portal client's shared invoice PDF readable", async () => {
    const [{ ok }] = await db.as<{ ok: boolean }>(s.portal, "select public.portal_can_read_file('sent-invoice.pdf') as ok");
    expect(ok).toBe(true);
    expect(names(await db.as(s.portal, "select name from storage.objects"))).toEqual(["sent-invoice"]);
    // The client's own snapshot is unaffected too.
    const [{ snapshot }] = await db.as<{ snapshot: { documents: { title: string }[] } }>(s.portal, "select public.portal_snapshot(null) as snapshot");
    expect(snapshot.documents.map(d => d.title)).toContain("sent-invoice");
  });
});

describe("rolling the migration back", () => {
  let db: Db;
  let s: Seed;

  beforeAll(async () => {
    db = await createDb();
    s = await seed(db);
  });
  afterAll(() => db?.close());

  it("removes only the finance document policies and keeps finance tables locked", async () => {
    expect(await db.as(s.editor, "select title from public.documents where title = 'invoice-kind'")).toEqual([]);
    await db.pg.exec(migration(ROLLBACK));

    // Back to the previous behaviour: Documents access sees every document.
    expect(titles(await db.as(s.editor, "select title from public.documents"))).toEqual([...OTHER_TITLES, ...FINANCE_TITLES].sort());
    expect(names(await db.as(s.editor, "select name from storage.objects"))).toEqual([...OTHER_TITLES, ...FINANCE_TITLES].sort());

    // Nothing wider than that: finance tables and other sections stay closed.
    for (const table of ["invoices", "payments", "expenses", "hub_settings"]) {
      expect(await db.as(s.editor, `select * from public.${table}`)).toEqual([]);
    }
    expect(await db.as(s.contributor, "select title from public.documents")).toEqual([]);
    expect(await db.as(s.contributor, "select name from storage.objects")).toEqual([]);
    expect(await db.admin("select proname from pg_proc where proname in ('hub_is_finance_document','hub_is_finance_file')")).toEqual([]);

    // Applying it again restores the lockdown.
    await db.pg.exec(migration(MIGRATION));
    expect(titles(await db.as(s.editor, "select title from public.documents"))).toEqual(OTHER_TITLES);
  });
});
