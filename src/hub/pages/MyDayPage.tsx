import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { addDays, format, parseISO } from "date-fns";
import { ArrowRight, CalendarCheck, CalendarRange, CheckCheck, CircleAlert, ListChecks, ListTodo, Sparkles, SquareKanban, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useHubAuth } from "../auth/HubAuthProvider";
import { BlurFade } from "../components/motion/blur-fade";
import { PRIORITY_STYLE, STATUS_COLOR, TaskDueDate } from "../components/tasks/TaskCard";
import { TaskSheet } from "../components/tasks/TaskSheet";
import { EmptyState, Pill, SkeletonBlock } from "../components/ui";
import { useTeamWins } from "../lib/achievements";
import { formatDate } from "../lib/format";
import { groupMyDay, hubToday } from "../lib/my-day";
import { sortByPosition, useTasks } from "../lib/tasks";
import { TASK_PRIORITY_LABEL, TASK_STATUS_LABEL, type Task, type TaskStatus } from "../lib/types";

const LATEST_WINS = 5;

const nairobiHour = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", hour: "numeric", hourCycle: "h23" });

function greeting(now = new Date()) {
  const hour = Number(nairobiHour.format(now));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

/** Due label for the Due now block, judged against the Hub's (Nairobi) date. */
function DueNowLabel({ task, today }: { task: Task; today: string }) {
  if (!task.due_date) return null;
  return task.due_date < today
    ? <Pill tone="warning">Overdue · {format(parseISO(task.due_date), "d MMM")}</Pill>
    : <Pill tone="accent">Due today</Pill>;
}

function TaskRow({ task, onOpen, due }: { task: Task; onOpen: (task: Task) => void; due?: ReactNode }) {
  const priority = PRIORITY_STYLE[task.priority];
  const checklistDone = task.checklist.filter((item) => item.done).length;
  return (
    <li>
      <button type="button" onClick={() => onOpen(task)}
        className="flex w-full min-w-0 flex-col gap-2 rounded-xl px-3 py-3 text-left transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="break-words text-[0.9375rem] font-semibold leading-snug tracking-[-0.01em]">{task.title}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.6875rem] text-muted-foreground">
          <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold", priority.className)}>
            <priority.icon className="h-3 w-3" aria-hidden /> {TASK_PRIORITY_LABEL[task.priority]}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: STATUS_COLOR[task.status] }} />
            {TASK_STATUS_LABEL[task.status]}
          </span>
          {task.checklist.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <ListChecks className="h-3.5 w-3.5" aria-hidden />
              <span className="hub-tabular">{checklistDone}/{task.checklist.length}</span>
              <span className="sr-only">checklist steps done</span>
            </span>
          )}
          {due}
        </span>
      </button>
    </li>
  );
}

function Block({ id, title, icon: Icon, count, children }: { id: string; title: string; icon: LucideIcon; count?: number; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="hub-card min-w-0 p-4 md:p-5">
      <div className="mb-2 flex items-center justify-between gap-3 px-1">
        <h2 id={id} className="flex items-center gap-2 text-base font-semibold">
          <Icon className="h-4 w-4 text-on-tint" strokeWidth={1.8} aria-hidden /> {title}
        </h2>
        {count !== undefined && count > 0 && <span className="hub-tabular rounded-md bg-secondary px-2 py-0.5 text-xs text-muted-foreground">{count}</span>}
      </div>
      {children}
    </section>
  );
}

function Empty({ icon, title }: { icon: LucideIcon; title: string }) {
  return <EmptyState icon={icon} title={title} className="py-8" />;
}

function WinsBlock({ doneThisMonth }: { doneThisMonth: number }) {
  const wins = useTeamWins(0);
  if (wins.isError) return null;
  const latest = wins.data?.slice(0, LATEST_WINS) ?? [];
  return (
    <BlurFade delay={0.16}>
      <Block id="my-day-wins" title="Wins" icon={Sparkles}>
        <p className="flex items-center gap-2 px-1 text-sm">
          <CheckCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <span><span className="hub-tabular font-semibold">{doneThisMonth}</span> {doneThisMonth === 1 ? "task" : "tasks"} done this month</span>
        </p>
        <h3 className="mt-5 px-1 text-xs font-medium text-muted-foreground">Latest team wins</h3>
        {wins.isPending ? (
          <div role="status" className="mt-3 space-y-2">
            <span className="sr-only">Loading team wins</span>
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
          </div>
        ) : latest.length === 0 ? (
          <p className="mt-2 px-1 text-sm text-muted-foreground">No team wins logged yet.</p>
        ) : (
          <ul className="mt-1 divide-y divide-border/60">
            {latest.map((win) => (
              <li key={win.id} className="space-y-0.5 px-1 py-3">
                <p className="break-words text-sm font-semibold leading-snug">{win.title}</p>
                <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                  <time dateTime={win.achieved_on} className="hub-tabular">{formatDate(win.achieved_on)}</time>
                  {win.credit && <span className="break-words font-medium text-on-tint">Credit to {win.credit}</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
        <Link to="/hub/achievements"
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-medium text-on-tint hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          See all achievements <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </Block>
    </BlurFade>
  );
}

export default function MyDayPage() {
  const { status, session, displayName, canAccess } = useHubAuth();
  const canManage = status !== "contributor";
  const tasksQuery = useTasks(!canManage);
  const [sheet, setSheet] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });

  const all = useMemo(() => (tasksQuery.data?.status === "ok" ? tasksQuery.data.tasks : []), [tasksQuery.data]);
  const today = hubToday();
  const userId = session?.user.id ?? "";
  const day = useMemo(() => groupMyDay(all, userId, today), [all, userId, today]);
  const tomorrow = format(addDays(parseISO(today), 1), "yyyy-MM-dd");
  const taskVisible = !!sheet.task && all.some((task) => task.id === sheet.task?.id);

  useEffect(() => {
    if (sheet.open && !taskVisible) setSheet({ open: false, task: null });
  }, [sheet.open, taskVisible]);

  const allLabels = useMemo(() => [...new Set(all.flatMap((t) => t.labels))].sort(), [all]);
  const lastPosition = (taskStatus: TaskStatus) => sortByPosition(all.filter((t) => t.status === taskStatus)).at(-1)?.position;
  const openTask = (task: Task) => setSheet({ open: true, task });
  const weekCount = day.thisWeek.reduce((sum, group) => sum + group.tasks.length, 0);

  return (
    <div className="min-w-0">
      <BlurFade>
        <header className="mb-7">
          <p className="mb-2 flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden /> My Day
          </p>
          <h1 className="break-words text-3xl font-semibold tracking-[-0.04em] md:text-[2.5rem]">
            {greeting()}, {displayName}<span className="text-primary">.</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            <time dateTime={today}>{format(parseISO(today), "EEEE, d MMMM yyyy")}</time>
          </p>
        </header>
      </BlurFade>

      {tasksQuery.isError ? (
        <div className="hub-card p-6" role="alert">
          <EmptyState icon={CircleAlert} title="Your tasks couldn't be loaded" description="Check your connection and try again." />
          <Button variant="outline" className="mx-auto flex rounded-xl" onClick={() => void tasksQuery.refetch()} disabled={tasksQuery.isFetching}>
            {tasksQuery.isFetching ? "Trying again…" : "Try again"}
          </Button>
        </div>
      ) : tasksQuery.data?.status === "missing" ? (
        <div className="hub-card">
          <EmptyState icon={SquareKanban} title="Your task workspace is almost ready" description="Tasks will appear here once setup is complete." />
        </div>
      ) : !tasksQuery.data ? (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]" role="status" aria-label="Loading your day">
          <div className="space-y-5"><SkeletonBlock className="h-56 rounded-2xl" /><SkeletonBlock className="h-56 rounded-2xl" /></div>
          <div className="space-y-5"><SkeletonBlock className="h-48 rounded-2xl" /><SkeletonBlock className="h-48 rounded-2xl" /></div>
        </div>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0 space-y-5">
            <BlurFade delay={0.04}>
              <Block id="my-day-due" title="Due now" icon={CalendarCheck} count={day.dueNow.length}>
                {day.dueNow.length === 0 ? <Empty icon={CalendarCheck} title="Nothing due today" /> : (
                  <ul className="space-y-0.5">
                    {day.dueNow.map((task) => <TaskRow key={task.id} task={task} onOpen={openTask} due={<DueNowLabel task={task} today={today} />} />)}
                  </ul>
                )}
              </Block>
            </BlurFade>
            <BlurFade delay={0.08}>
              <Block id="my-day-week" title="This week" icon={CalendarRange} count={weekCount}>
                {day.thisWeek.length === 0 ? <Empty icon={CalendarRange} title="Nothing else due this week" /> : (
                  <div className="space-y-4">
                    {day.thisWeek.map((group) => (
                      <div key={group.date}>
                        <h3 className="px-1 text-xs font-medium text-muted-foreground">
                          <time dateTime={group.date}>{group.date === tomorrow ? "Tomorrow" : format(parseISO(group.date), "EEEE, d MMM")}</time>
                        </h3>
                        <ul className="mt-1 space-y-0.5">
                          {group.tasks.map((task) => <TaskRow key={task.id} task={task} onOpen={openTask} />)}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </Block>
            </BlurFade>
          </div>
          <div className="min-w-0 space-y-5">
            <BlurFade delay={0.12}>
              <Block id="my-day-next" title="In progress / up next" icon={ListTodo} count={day.upNext.length}>
                {day.upNext.length === 0 ? <Empty icon={ListTodo} title="Nothing else on your list" /> : (
                  <ul className="space-y-0.5">
                    {day.upNext.map((task) => <TaskRow key={task.id} task={task} onOpen={openTask} due={<TaskDueDate task={task} />} />)}
                  </ul>
                )}
              </Block>
            </BlurFade>
            {canAccess("achievements") && <WinsBlock doneThisMonth={day.doneThisMonth} />}
          </div>
        </div>
      )}

      <TaskSheet open={sheet.open && taskVisible} onOpenChange={(open) => setSheet((s) => ({ ...s, open }))}
        task={sheet.task} allLabels={allLabels} lastPosition={lastPosition} />
    </div>
  );
}
