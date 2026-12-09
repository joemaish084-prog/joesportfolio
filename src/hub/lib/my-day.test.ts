import { describe, expect, it } from "vitest";
import { groupMyDay, hubDateOf, hubToday } from "./my-day";
import type { Task } from "./types";

const TODAY = "2026-12-09";
const ME = "user-me";

const task = (id: string, extra: Partial<Task> = {}) => ({
  id, title: id, status: "todo", priority: "medium", assigned_to: ME, due_date: null,
  position: 1000, completed_at: null, archived_at: null, created_at: "2026-11-01T00:00:00Z",
  ...extra,
}) as Task;

const ids = (tasks: Task[]) => tasks.map((t) => t.id);

describe("My Day grouping", () => {
  it("only includes tasks assigned to the user", () => {
    const tasks = [
      task("mine", { due_date: TODAY }),
      task("theirs", { due_date: TODAY, assigned_to: "someone-else" }),
      task("unassigned", { due_date: TODAY, assigned_to: null }),
      task("theirs-done", { status: "done", completed_at: "2026-12-05T10:00:00Z", assigned_to: "someone-else" }),
      task("unassigned-done", { status: "done", completed_at: "2026-12-05T10:00:00Z", assigned_to: null }),
    ];
    const day = groupMyDay(tasks, ME, TODAY);
    expect(ids(day.dueNow)).toEqual(["mine"]);
    expect(day.thisWeek).toEqual([]);
    expect(day.upNext).toEqual([]);
    expect(day.doneThisMonth).toBe(0);
  });

  it("puts overdue and due-today tasks in dueNow, oldest first", () => {
    const tasks = [
      task("today", { due_date: "2026-12-09" }),
      task("older", { due_date: "2026-11-20" }),
      task("yesterday", { due_date: "2026-12-08" }),
      task("tomorrow", { due_date: "2026-12-10" }),
    ];
    expect(ids(groupMyDay(tasks, ME, TODAY).dueNow)).toEqual(["older", "yesterday", "today"]);
  });

  it("groups the next seven days by date, tomorrow through today+7", () => {
    const tasks = [
      task("later-same-day", { due_date: "2026-12-12", priority: "low" }),
      task("edge", { due_date: "2026-12-16" }),
      task("beyond", { due_date: "2026-12-17" }),
      task("tomorrow", { due_date: "2026-12-10" }),
      task("urgent-same-day", { due_date: "2026-12-12", priority: "urgent" }),
      task("today", { due_date: TODAY }),
    ];
    const day = groupMyDay(tasks, ME, TODAY);
    expect(day.thisWeek.map((g) => g.date)).toEqual(["2026-12-10", "2026-12-12", "2026-12-16"]);
    expect(ids(day.thisWeek[1].tasks)).toEqual(["urgent-same-day", "later-same-day"]);
    expect(ids(day.upNext)).toEqual(["beyond"]);
  });

  it("does not drift across month and year ends", () => {
    const day = groupMyDay(
      [task("jan-7", { due_date: "2027-01-07" }), task("jan-8", { due_date: "2027-01-08" })],
      ME,
      "2026-12-31",
    );
    expect(day.thisWeek.map((g) => g.date)).toEqual(["2027-01-07"]);
    expect(ids(day.upNext)).toEqual(["jan-8"]);
  });

  it("upNext holds undated and later tasks ordered by priority then position", () => {
    const tasks = [
      task("low-first", { priority: "low", position: 1 }),
      task("medium-late", { priority: "medium", position: 3000, due_date: "2027-02-01" }),
      task("urgent", { priority: "urgent", position: 9000 }),
      task("medium-early", { priority: "medium", position: 2000 }),
      task("high", { priority: "high", position: 5000, due_date: "2026-12-30" }),
    ];
    expect(ids(groupMyDay(tasks, ME, TODAY).upNext)).toEqual([
      "urgent", "high", "medium-early", "medium-late", "low-first",
    ]);
  });

  it("excludes done and archived tasks from the lists", () => {
    const tasks = [
      task("done-overdue", { status: "done", due_date: "2026-12-01", completed_at: "2026-12-02T08:00:00Z" }),
      task("done-undated", { status: "done", completed_at: "2026-12-02T08:00:00Z" }),
      task("archived-today", { due_date: TODAY, archived_at: "2026-12-08T08:00:00Z" }),
      task("archived-undated", { archived_at: "2026-12-08T08:00:00Z" }),
      task("review", { status: "review", due_date: TODAY }),
    ];
    const day = groupMyDay(tasks, ME, TODAY);
    expect(ids(day.dueNow)).toEqual(["review"]);
    expect(day.thisWeek).toEqual([]);
    expect(day.upNext).toEqual([]);
  });

  it("counts done tasks completed this month in Nairobi time", () => {
    const done = (id: string, completed_at: string | null) => task(id, { status: "done", completed_at });
    const day = groupMyDay(
      [
        done("dec-1-nairobi", "2026-11-30T21:30:00Z"),
        done("late-november", "2026-11-30T20:59:59Z"),
        done("mid-december", "2026-12-05T12:00:00Z"),
        done("earlier-month", "2026-10-15T12:00:00Z"),
        done("no-timestamp", null),
      ],
      ME,
      TODAY,
    );
    expect(day.doneThisMonth).toBe(2);
  });

  it("returns empty groups for no tasks", () => {
    expect(groupMyDay([], ME, TODAY)).toEqual({ dueNow: [], thisWeek: [], upNext: [], doneThisMonth: 0 });
  });

  it("does not mutate the input", () => {
    const tasks = [task("b", { due_date: "2026-12-08" }), task("a", { due_date: "2026-11-01" })];
    groupMyDay(tasks, ME, TODAY);
    expect(ids(tasks)).toEqual(["b", "a"]);
  });
});

describe("Nairobi dates", () => {
  it("hubToday returns the Nairobi date, not the UTC date", () => {
    expect(hubToday(new Date("2026-12-08T21:30:00Z"))).toBe("2026-12-09");
    expect(hubToday(new Date("2026-12-08T20:59:59Z"))).toBe("2026-12-08");
  });

  it("hubDateOf returns the Nairobi date of a timestamp", () => {
    expect(hubDateOf("2026-11-30T21:00:00Z")).toBe("2026-12-01");
    expect(hubDateOf("2026-11-30T20:59:59Z")).toBe("2026-11-30");
  });
});
