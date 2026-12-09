import { TASK_PRIORITIES, type Task } from "./types";

export type MyDay = {
  /** Overdue and due today, oldest first. */
  dueNow: Task[];
  /** Tomorrow through today + 7, one entry per date that has work. */
  thisWeek: { date: string; tasks: Task[] }[];
  /** Undated and later work, by priority then board position. */
  upNext: Task[];
  /** Tasks the user finished in the current Nairobi month. */
  doneThisMonth: number;
};

const WEEK_DAYS = 7;
const priorityRank = (task: Task) => TASK_PRIORITIES.indexOf(task.priority);

const nairobiDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit",
});

function nairobiParts(date: Date): string {
  const parts = nairobiDate.formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The Hub's business date (yyyy-MM-dd), always Nairobi, wherever the browser is. */
export function hubToday(now = new Date()): string {
  return nairobiParts(now);
}

/** The Nairobi date (yyyy-MM-dd) of an ISO timestamp. */
export function hubDateOf(iso: string): string {
  return nairobiParts(new Date(iso));
}

/** Calendar arithmetic on a yyyy-MM-dd string, so the machine's timezone never matters. */
function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

const byPriorityThenPosition = (a: Task, b: Task) =>
  priorityRank(a) - priorityRank(b) || a.position - b.position || a.created_at.localeCompare(b.created_at);

/** Splits one person's tasks into the blocks on the My Day screen. */
export function groupMyDay(tasks: Task[], userId: string, today: string): MyDay {
  const mine = tasks.filter((task) => task.assigned_to === userId && !task.archived_at);
  const weekEnd = addDays(today, WEEK_DAYS);
  const month = today.slice(0, 7);

  const dueNow: Task[] = [];
  const upNext: Task[] = [];
  const byDate = new Map<string, Task[]>();
  let doneThisMonth = 0;

  for (const task of mine) {
    if (task.status === "done") {
      if (task.completed_at && hubDateOf(task.completed_at).startsWith(month)) doneThisMonth++;
      continue;
    }
    const due = task.due_date;
    if (due && due <= today) dueNow.push(task);
    else if (due && due <= weekEnd) byDate.set(due, [...(byDate.get(due) ?? []), task]);
    else upNext.push(task);
  }

  return {
    dueNow: dueNow.sort((a, b) => a.due_date!.localeCompare(b.due_date!) || byPriorityThenPosition(a, b)),
    thisWeek: [...byDate.keys()].sort().map((date) => ({ date, tasks: byDate.get(date)!.sort(byPriorityThenPosition) })),
    upNext: upNext.sort(byPriorityThenPosition),
    doneThisMonth,
  };
}
