import { describe, expect, it } from "vitest";
import { compactMoney, formatMoney, fromMinor, parseMoney, parseSignedMoney, toMinor } from "./money";
import {
  balanceHistory, balances, categoryBreakdown, dailySpend, filterTransactions, monthlySeries, presetRange,
  summarise, type Account, type FinCategory, type FinTx,
} from "./finCentre";

const acct = (o: Partial<Account> & { id: string }): Account => ({
  name: o.id, kind: "bank", pocket: "business", institution: null, currency: "KES", base_rate: 1,
  opening_balance: 0, opening_date: "2026-01-01", notes: null, archived_at: null, ...o,
});
const tx = (o: Partial<FinTx> & { id: string; account_id: string; amount: number; kind: FinTx["kind"] }): FinTx => ({
  occurred_on: "2026-02-10", category_id: null, description: "x", counterparty: null, notes: null, transfer_id: null, ...o,
});
const range = { from: "2026-02-01", to: "2026-02-28" };

describe("money", () => {
  it("adds without float drift", () => {
    expect(fromMinor(toMinor(0.1) + toMinor(0.2))).toBe(0.3);
    expect(toMinor(1.005)).toBe(101);
    expect(toMinor("1,234.56")).toBe(123456);
    expect(toMinor(-2.5)).toBe(-250);
    expect(toMinor(NaN)).toBe(0);
  });
  it("parses typed amounts strictly", () => {
    expect(parseMoney("45,000")).toBe(45000);
    expect(parseMoney("12.5")).toBe(12.5);
    for (const bad of ["", "0", "-5", "12.345", "abc", "1e5", "1000000000000"]) expect(parseMoney(bad)).toBeNull();
    expect(parseSignedMoney("-1,200.50")).toBe(-1200.5);
    expect(parseSignedMoney("0")).toBe(0);
    expect(parseSignedMoney("1.234")).toBeNull();
  });
  it("formats", () => {
    expect(formatMoney(45000)).toBe("KES 45,000");
    expect(formatMoney(-12.5, "USD")).toBe("−USD 12.50");
    expect(compactMoney(1_200_000)).toMatch(/1\.2M/i);
    expect(compactMoney(1_080_000)).toMatch(/1\.08M/i);
  });
});

describe("balances", () => {
  const accounts = [acct({ id: "a", opening_balance: 1000 }), acct({ id: "b", opening_date: "2026-02-15", opening_balance: 50 })];
  const txs = [
    tx({ id: "1", account_id: "a", amount: 250.1, kind: "income" }),
    tx({ id: "2", account_id: "a", amount: -50.05, kind: "expense", occurred_on: "2026-02-20" }),
    tx({ id: "3", account_id: "b", amount: 10, kind: "income", occurred_on: "2026-02-16" }),
  ];
  it("is opening plus transactions, in cents", () => {
    const b = balances(accounts, txs);
    expect(b.get("a")).toBe(toMinor(1200.05));
    expect(b.get("b")).toBe(toMinor(60));
  });
  it("respects the as-of date and opening dates", () => {
    expect(balances(accounts, txs, "2026-02-12").get("a")).toBe(toMinor(1250.1));
    expect(balances(accounts, txs, "2026-02-12").get("b")).toBe(0);
    expect(balances(accounts, txs, "2026-02-15").get("b")).toBe(toMinor(50));
  });
});

describe("summary", () => {
  const accounts = [
    acct({ id: "biz", opening_balance: 100000 }),
    acct({ id: "me", pocket: "personal", opening_balance: 20000 }),
    acct({ id: "mpesa", kind: "mpesa", pocket: "personal", opening_balance: 5000 }),
    acct({ id: "fund", kind: "investment", pocket: "personal", opening_balance: 40000 }),
    acct({ id: "card", kind: "credit_card", pocket: "personal", opening_balance: -15000 }),
    acct({ id: "usd", pocket: "personal", currency: "USD", base_rate: 130, opening_balance: 100 }),
    acct({ id: "old", archived_at: "2026-01-02T00:00:00Z", opening_balance: 999999 }),
  ];
  const txs = [
    tx({ id: "i1", account_id: "biz", amount: 60000, kind: "income" }),
    tx({ id: "e1", account_id: "biz", amount: -20000, kind: "expense" }),
    tx({ id: "e2", account_id: "me", amount: -4000, kind: "expense" }),
    tx({ id: "i2", account_id: "me", amount: 1000, kind: "income" }),
    // owner drawing of 30,000 with a 50 fee: a transfer, not income or expense (the fee is a cost)
    tx({ id: "t1", account_id: "biz", amount: -30000, kind: "transfer_out", transfer_id: "T" }),
    tx({ id: "t2", account_id: "me", amount: 30000, kind: "transfer_in", transfer_id: "T" }),
    tx({ id: "t3", account_id: "biz", amount: -50, kind: "transfer_fee", transfer_id: "T" }),
    tx({ id: "adj", account_id: "me", amount: -7, kind: "adjustment" }),
  ];
  it("never counts transfers as income or expense, but counts transfer fees as cost", () => {
    const s = summarise(accounts, txs, "all", range, "2026-02-28");
    expect(s.income).toBe(toMinor(61000));
    expect(s.expenses).toBe(toMinor(24050));
    expect(s.adjustments).toBe(toMinor(-7));
  });
  it("separates business from personal and treats joint as personal", () => {
    const biz = summarise(accounts, txs, "business", range, "2026-02-28");
    expect(biz.income).toBe(toMinor(60000));
    expect(biz.expenses).toBe(toMinor(20050));
    expect(biz.savingsRate).toBeCloseTo((60000 - 20050) / 60000, 6);
    const personal = summarise(accounts, txs, "personal", range, "2026-02-28");
    expect(personal.income).toBe(toMinor(1000));
    expect(personal.expenses).toBe(toMinor(4000));
  });
  it("ignores archived accounts in balances and converts other currencies at the manual rate", () => {
    const s = summarise(accounts, txs, "personal", range, "2026-02-28");
    // me 20000+30000+1000-4000-7, mpesa 5000, usd 100*130
    expect(s.available).toBe(toMinor(20000 + 30000 + 1000 - 4000 - 7 + 5000 + 13000));
    expect(s.invested).toBe(toMinor(40000));
    expect(s.liabilities).toBe(toMinor(15000));
    expect(s.netPosition).toBe(s.available + s.invested - s.liabilities);
    const all = summarise(accounts, txs, "all", range, "2026-02-28");
    expect(all.available).toBe(s.available + toMinor(100000 - 20000 - 30000 - 50 + 60000));
  });
  it("does not invent a rate when there is no income", () => {
    expect(summarise(accounts, [], "all", range, "2026-02-28").savingsRate).toBeNull();
  });
  it("only counts activity inside the range", () => {
    const s = summarise(accounts, [tx({ id: "z", account_id: "biz", amount: 500, kind: "income", occurred_on: "2026-03-05" })], "all", range, "2026-02-28");
    expect(s.income).toBe(0);
  });
});

describe("series", () => {
  const accounts = [acct({ id: "a", opening_balance: 1000 }), acct({ id: "p", pocket: "personal" })];
  const cats: FinCategory[] = [
    { id: "c1", name: "Food", kind: "expense", pocket: "any", archived_at: null },
    { id: "c2", name: "Rent", kind: "expense", pocket: "any", archived_at: null },
    { id: "c3", name: "Fun", kind: "expense", pocket: "any", archived_at: null },
  ];
  const txs = [
    tx({ id: "1", account_id: "a", amount: 500, kind: "income", occurred_on: "2026-01-05" }),
    tx({ id: "2", account_id: "a", amount: -100, kind: "expense", occurred_on: "2026-01-20", category_id: "c1" }),
    tx({ id: "3", account_id: "a", amount: -300, kind: "expense", occurred_on: "2026-02-03", category_id: "c2" }),
    tx({ id: "4", account_id: "a", amount: -50, kind: "expense", occurred_on: "2026-02-03", category_id: "c1" }),
    tx({ id: "5", account_id: "p", amount: -20, kind: "expense", occurred_on: "2026-02-04" }),
    tx({ id: "6", account_id: "a", amount: -5, kind: "transfer_fee", occurred_on: "2026-02-04", transfer_id: "T" }),
  ];
  it("groups cash flow by month", () => {
    const m = monthlySeries(accounts, txs, "all", { from: "2026-01-01", to: "2026-02-28" });
    expect(m.map(x => x.key)).toEqual(["2026-01", "2026-02"]);
    expect(m[0]).toMatchObject({ income: 500, expenses: 100, net: 400 });
    expect(m[1]).toMatchObject({ income: 0, expenses: 375, net: -375 });
  });
  it("breaks expenses down by category with the rest grouped", () => {
    const b = categoryBreakdown(accounts, cats, txs, "all", { from: "2026-02-01", to: "2026-02-28" }, 2);
    expect(b.map(x => x.name)).toEqual(["Rent", "Food", "Everything else"]);
    expect(b.reduce((s, x) => s + x.value, 0)).toBeCloseTo(375, 6);
    expect(b[2].value).toBeCloseTo(25, 6);
    expect(b.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 6);
  });
  it("daily spend adds up to total expenses", () => {
    const d = dailySpend(accounts, txs, "all", { from: "2026-02-01", to: "2026-02-28" });
    expect(d["2026-02-03"]).toBe(350);
    expect(Object.values(d).reduce((s, v) => s + v, 0)).toBe(375);
  });
  it("balance history starts at the opening balance and ends at the current balance", () => {
    const h = balanceHistory(accounts, txs, "business", { from: "2026-01-01", to: "2026-02-28" }, "net", 10);
    expect(h[0].value).toBe(1000);
    const last = h[h.length - 1];
    expect(last.date).toBe("2026-02-28");
    expect(last.value).toBe(1000 + 500 - 100 - 300 - 50 - 5);
    expect(h.every((p, i) => i === 0 || p.date > h[i - 1].date)).toBe(true);
  });
});

describe("filters and presets", () => {
  const accounts = [acct({ id: "a" }), acct({ id: "p", pocket: "personal" })];
  const txs = [
    tx({ id: "1", account_id: "a", amount: 500, kind: "income", description: "Acme invoice", occurred_on: "2026-02-05" }),
    tx({ id: "2", account_id: "p", amount: -20, kind: "expense", description: "Lunch", counterparty: "Java", occurred_on: "2026-02-06" }),
    tx({ id: "3", account_id: "p", amount: -900, kind: "expense", description: "Rent", occurred_on: "2026-03-01" }),
  ];
  it("filters by view, range, kind, account and text", () => {
    expect(filterTransactions(accounts, txs, { view: "personal" }).map(t => t.id)).toEqual(["2", "3"]);
    expect(filterTransactions(accounts, txs, { range: range }).map(t => t.id)).toEqual(["1", "2"]);
    expect(filterTransactions(accounts, txs, { kind: "income" }).map(t => t.id)).toEqual(["1"]);
    expect(filterTransactions(accounts, txs, { accountId: "p", q: "java" }).map(t => t.id)).toEqual(["2"]);
  });
  it("builds date presets", () => {
    const now = new Date(2026, 1, 15);
    expect(presetRange("this_month", now)).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(presetRange("last_month", now)).toEqual({ from: "2026-01-01", to: "2026-01-31" });
    expect(presetRange("90d", now)).toEqual({ from: "2025-11-17", to: "2026-02-15" });
    expect(presetRange("all", now, "2025-06-01")).toEqual({ from: "2025-06-01", to: "2026-02-15" });
  });
});
