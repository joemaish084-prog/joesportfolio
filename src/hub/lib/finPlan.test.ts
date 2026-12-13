import { describe, expect, it } from "vitest";
import { averageMonthlySpend, budgetProgress, categoryAverages, goalProgress, type Budget, type Goal } from "./finPlan";
import type { Account, FinCategory, FinTx } from "./finCentre";

const acct = (o: Partial<Account> & { id: string }): Account => ({
  name: o.id, kind: "bank", pocket: "personal", institution: null, currency: "KES", base_rate: 1,
  opening_balance: 0, opening_date: "2025-01-01", notes: null, archived_at: null, ...o,
});
const tx = (o: Partial<FinTx> & { id: string; account_id: string; amount: number; kind: FinTx["kind"] }): FinTx => ({
  occurred_on: "2026-02-10", category_id: null, description: "x", counterparty: null, notes: null, transfer_id: null, ...o,
});
const cats: FinCategory[] = [
  { id: "food", name: "Food", kind: "expense", pocket: "any", archived_at: null },
  { id: "fun", name: "Fun", kind: "expense", pocket: "any", archived_at: null },
  { id: "rent", name: "Rent", kind: "expense", pocket: "any", archived_at: null },
];
const accounts = [acct({ id: "mp" }), acct({ id: "biz", pocket: "business" })];
const budget = (category_id: string, monthly_amount: number): Budget => ({ id: `b-${category_id}`, category_id, monthly_amount });
const now = new Date(2026, 1, 15); // 15 Feb 2026, 28-day month

describe("budgetProgress", () => {
  const txs = [
    tx({ id: "1", account_id: "mp", amount: -3000, kind: "expense", category_id: "food" }),
    tx({ id: "2", account_id: "mp", amount: -1500.5, kind: "expense", category_id: "food", occurred_on: "2026-02-14" }),
    tx({ id: "3", account_id: "mp", amount: -9000, kind: "expense", category_id: "fun" }),
    tx({ id: "4", account_id: "mp", amount: -700, kind: "expense", category_id: "rent", occurred_on: "2026-01-31" }), // last month
    tx({ id: "5", account_id: "mp", amount: -250, kind: "expense", category_id: null }), // unbudgeted
    tx({ id: "6", account_id: "mp", amount: 5000, kind: "income" }),
    tx({ id: "7", account_id: "mp", amount: -50, kind: "transfer_fee", transfer_id: "T" }),
    tx({ id: "8", account_id: "biz", amount: -400, kind: "expense", category_id: "food" }),
  ];
  const budgets = [budget("food", 6000), budget("fun", 8000), budget("rent", 20000)];

  it("measures this month's spending against each limit in cents", () => {
    const p = budgetProgress(accounts, cats, txs, budgets, "personal", now);
    const food = p.rows.find(r => r.categoryId === "food")!;
    expect(food.spent).toBe(450050);
    expect(food.limit).toBe(600000);
    expect(food.remaining).toBe(150000 - 50);
    expect(food.status).toBe("warn"); // 75% spent but pace says over
    expect(p.rows.find(r => r.categoryId === "rent")!.spent).toBe(0); // January's rent is not February's
  });

  it("flags overspending and warns when the pace will overshoot", () => {
    const p = budgetProgress(accounts, cats, txs, budgets, "personal", now);
    expect(p.rows.find(r => r.categoryId === "fun")!.status).toBe("over");
    const food = p.rows.find(r => r.categoryId === "food")!;
    expect(food.projected).toBe(Math.round((450050 * 28) / 15));
    expect(food.status).toBe("warn");
    expect(p.rows.find(r => r.categoryId === "rent")!.status).toBe("ok");
  });

  it("follows the view and reports unbudgeted spending and totals", () => {
    const all = budgetProgress(accounts, cats, txs, budgets, "all", now);
    expect(all.rows.find(r => r.categoryId === "food")!.spent).toBe(450050 + 40000);
    const p = budgetProgress(accounts, cats, txs, budgets, "personal", now);
    expect(p.unbudgeted).toBe(25000 + 5000); // uncategorised 250 + transfer fee 50
    expect(p.totalLimit).toBe(3400000);
    expect(p.totalSpent).toBe(450050 + 900000);
  });

  it("does not project a past month", () => {
    const p = budgetProgress(accounts, cats, txs, budgets, "personal", new Date(2026, 3, 2), "2026-02");
    expect(p.rows.find(r => r.categoryId === "food")!.projected).toBe(450050);
  });
});

describe("goalProgress", () => {
  const goalAcc = acct({ id: "ef", kind: "savings", opening_balance: 10000, opening_date: "2025-11-01" });
  const goal = (o: Partial<Goal> = {}): Goal => ({ id: "g", name: "Emergency fund", kind: "emergency", target_amount: 100000, account_id: "ef", target_date: null, archived_at: null, ...o });
  const deposits = [
    tx({ id: "a", account_id: "ef", amount: 10000, kind: "transfer_in", transfer_id: "T1", occurred_on: "2026-01-01" }),
    tx({ id: "b", account_id: "ef", amount: 10000, kind: "transfer_in", transfer_id: "T2", occurred_on: "2026-02-01" }),
  ];

  it("takes progress from the linked account's real balance", () => {
    const p = goalProgress(goal(), [goalAcc], deposits, now);
    expect(p.saved).toBe(3000000);
    expect(p.pct).toBeCloseTo(0.3, 6);
    expect(p.remaining).toBe(7000000);
  });

  it("estimates completion from the last 90 days' real pace", () => {
    const p = goalProgress(goal(), [goalAcc], deposits, now);
    // 90 days back from 15 Feb is 17 Nov 2025: balance then 10,000, now 30,000 => 20,000 over 2.957 months
    expect(p.monthlyRate!).toBeGreaterThan(6500_00);
    expect(p.monthlyRate!).toBeLessThan(7000_00);
    expect(p.etaDate).toMatch(/^2026-12-/); // 70,000 left at ~6,764 a month
    expect(p.status).toBe("on_track");
  });

  it("says behind when the pace misses the target date and gives the monthly amount needed", () => {
    const p = goalProgress(goal({ target_date: "2026-06-15" }), [goalAcc], deposits, now);
    expect(p.status).toBe("behind");
    expect(p.requiredPerMonth!).toBeGreaterThan(p.monthlyRate!);
    expect(p.requiredPerMonth).toBe(Math.round(7000000 / (120 / 30.4375)));
  });

  it("is on track when the pace beats the date", () => {
    const p = goalProgress(goal({ target_amount: 40000, target_date: "2026-12-31" }), [goalAcc], deposits, now);
    expect(p.status).toBe("on_track");
  });

  it("is done at the target, never above 100%, and shows no estimate without history", () => {
    expect(goalProgress(goal({ target_amount: 25000 }), [goalAcc], deposits, now)).toMatchObject({ status: "done", pct: 1, remaining: 0 });
    const fresh = acct({ id: "ef", kind: "savings", opening_balance: 500, opening_date: "2026-02-12" });
    const p = goalProgress(goal(), [fresh], [], now);
    expect(p.monthlyRate).toBeNull();
    expect(p.etaDate).toBeNull();
    expect(p.status).toBe("no_data");
  });

  it("counts a negative pace as behind, not as a date", () => {
    const drain = [tx({ id: "d", account_id: "ef", amount: -5000, kind: "expense", occurred_on: "2026-02-05" })];
    const p = goalProgress(goal({ target_date: "2027-01-01" }), [goalAcc], drain, now);
    expect(p.etaDate).toBeNull();
    expect(p.status).toBe("behind");
  });

  it("converts other currencies at the account's manual rate", () => {
    const usd = acct({ id: "ef", kind: "savings", currency: "USD", base_rate: 130, opening_balance: 100, opening_date: "2025-11-01" });
    expect(goalProgress(goal({ target_amount: 26000 }), [usd], [], now).saved).toBe(1300000);
  });
});

describe("averageMonthlySpend", () => {
  it("averages the last three full months, costs only", () => {
    const txs = [
      tx({ id: "1", account_id: "mp", amount: -3000, kind: "expense", occurred_on: "2025-11-20" }),
      tx({ id: "2", account_id: "mp", amount: -6000, kind: "expense", occurred_on: "2025-12-02" }),
      tx({ id: "3", account_id: "mp", amount: -3000, kind: "transfer_fee", transfer_id: "T", occurred_on: "2026-01-10" }),
      tx({ id: "4", account_id: "mp", amount: -9999, kind: "expense", occurred_on: "2026-02-03" }), // current month excluded
      tx({ id: "5", account_id: "mp", amount: -5000, kind: "transfer_out", transfer_id: "U", occurred_on: "2026-01-10" }),
      tx({ id: "6", account_id: "mp", amount: 7000, kind: "income", occurred_on: "2026-01-12" }),
    ];
    expect(averageMonthlySpend(accounts, txs, "all", now)).toBe(Math.round(1200000 / 3));
  });
});

describe("categoryAverages", () => {
  const txs = [
    tx({ id: "1", account_id: "mp", amount: -3000, kind: "expense", category_id: "food", occurred_on: "2025-11-20" }),
    tx({ id: "2", account_id: "mp", amount: -6000, kind: "expense", category_id: "food", occurred_on: "2025-12-02" }),
    tx({ id: "3", account_id: "mp", amount: -1500, kind: "expense", category_id: "fun", occurred_on: "2026-01-10" }),
    tx({ id: "4", account_id: "mp", amount: -999, kind: "expense", category_id: "food", occurred_on: "2026-02-03" }), // this month: excluded
    tx({ id: "5", account_id: "mp", amount: -200, kind: "expense", category_id: null, occurred_on: "2026-01-05" }), // uncategorised: skipped
    tx({ id: "6", account_id: "biz", amount: -3000, kind: "expense", category_id: "food", occurred_on: "2026-01-06" }),
  ];
  it("averages each category over the last three full months", () => {
    const personal = categoryAverages(accounts, txs, "personal", now);
    expect(personal.get("food")).toBe(300000); // (3000 + 6000) / 3 months
    expect(personal.get("fun")).toBe(50000);
    expect(personal.has("rent")).toBe(false);
    expect(categoryAverages(accounts, txs, "all", now).get("food")).toBe(400000); // adds the business 3,000
  });
  it("is empty without a full month of history", () => {
    expect(categoryAverages(accounts, [tx({ id: "x", account_id: "mp", amount: -10, kind: "expense", category_id: "food" })], "all", now).size).toBe(0);
  });
});
