import { useState } from "react";
import { Link } from "react-router-dom";
import { Banknote, BarChart3, Check, ChevronRight, FileCheck2, ListChecks, Plus, SquareKanban, Target, Trophy, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useHubAuth } from "../auth/HubAuthProvider";
import { AchievementProgress } from "../components/achievements/AchievementProgress";
import { MonthlyTargets } from "../components/achievements/MonthlyTargets";
import { TeamWins } from "../components/achievements/TeamWins";
import { EmptyState, PageHeader, SkeletonBlock } from "../components/ui";
import { useAchievementTotals } from "../lib/achievements";
import type { HubWin } from "../lib/types";

type Metric = { id: string; label: string; to: string; icon: LucideIcon; targets: readonly number[] };
const COMMON_TARGETS = [1, 5, 10, 25, 50, 100];
const EARLY_TARGETS = [1, 3, 5, 10, 25, 50];
const METRICS: Metric[] = [
  { id: "tasks", label: "Tasks completed", to: "/hub/tasks", icon: SquareKanban, targets: COMMON_TARGETS },
  { id: "onboarding", label: "Onboarding steps completed", to: "/hub/onboarding", icon: ListChecks, targets: COMMON_TARGETS },
  { id: "deals", label: "Deals won", to: "/hub/pipeline", icon: Target, targets: EARLY_TARGETS },
  { id: "documents", label: "Documents signed", to: "/hub/documents", icon: FileCheck2, targets: EARLY_TARGETS },
  { id: "reports", label: "Reports added", to: "/hub/reports", icon: BarChart3, targets: EARLY_TARGETS },
  { id: "payments", label: "Payments recorded", to: "/hub/finance", icon: Banknote, targets: COMMON_TARGETS },
];

function MilestoneCard({ metric, total }: { metric: Metric; total: number }) {
  const { canOpen } = useHubAuth();
  const { label, to, icon: Icon, targets } = metric;
  const nextTarget = targets.find((target) => target > total);
  const heading = (
    <>
      <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <h3 className="flex-1 text-sm font-semibold">
        {label}
      </h3>
    </>
  );
  return (
    <article className="hub-card flex min-w-0 flex-col p-4 md:p-5">
      {canOpen(to) ? (
        <Link to={to} className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {heading}
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
        </Link>
      ) : (
        <div className="flex items-center gap-2.5">{heading}</div>
      )}
      <p className="hub-tabular my-4 text-3xl font-bold tracking-tight">{total.toLocaleString()}</p>
      <div className="mt-auto">
        <ul className="flex flex-wrap gap-1.5" aria-label={`${label} milestones`}>
          {targets.map((target) => (
            <li key={target} className={cn(
              "hub-tabular flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium",
              target <= total ? "bg-tint text-on-tint" : "bg-secondary text-muted-foreground",
            )}>
              {target <= total && <Check className="h-3 w-3" aria-hidden="true" />}
              {target}<span className="sr-only">{target <= total ? " reached" : " to reach"}</span>
            </li>
          ))}
        </ul>
        {nextTarget ? (
          <>
            <p className="mb-2 mt-3 text-xs text-muted-foreground">{total} of {nextTarget} toward the next milestone</p>
            <AchievementProgress total={total} target={nextTarget} label={`${label} toward the next milestone`} />
          </>
        ) : (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-on-tint"><Check className="h-3.5 w-3.5" aria-hidden="true" />All milestones reached</p>
        )}
      </div>
    </article>
  );
}

export default function AchievementsPage() {
  const { status } = useHubAuth();
  const contributor = status === "contributor";
  const [winEditor, setWinEditor] = useState<{ win: HubWin | null } | null>(null);
  const totals = useAchievementTotals();
  const counts = new Map(totals.data?.map(({ metric, total }) => [metric, total]));
  const metrics = METRICS.flatMap((metric) => {
    const total = counts.get(metric.id);
    return total === undefined ? [] : [{ metric, total }];
  });
  const reached = metrics.reduce((sum, { metric, total }) =>
    sum + metric.targets.filter((target) => total >= target).length, 0);

  return (
    <>
      <PageHeader
        title="Achievements"
        subtitle={contributor ? "See the progress you’ve made on your assigned tasks." : "See how far the team has come and give credit for the wins along the way."}
        actions={!contributor && (
          <Button type="button" className="rounded-full" onClick={() => setWinEditor({ win: null })}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />Log a win
          </Button>
        )}
      />
      {!contributor && <MonthlyTargets />}
      <div className={cn("grid items-start gap-6", !contributor && "xl:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]")}>
        <section className="min-w-0 space-y-4" aria-labelledby="milestones-title">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-tint p-4 text-on-tint md:p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-card">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="milestones-title" className="text-lg font-semibold">Milestones</h2>
                <p className="text-sm">{contributor ? "Based on the tasks you can access." : "Updated from the hub records you can access."}</p>
              </div>
            </div>
            {metrics.length > 0 && (
              <p className="hub-tabular rounded-full bg-card px-3 py-1.5 text-sm font-semibold">{reached} reached</p>
            )}
          </div>
          {totals.isPending ? (
            <div role="status" className="grid gap-3 sm:grid-cols-2">
              <span className="sr-only">Loading milestones</span>
              <SkeletonBlock className="h-44" />
              {!contributor && <SkeletonBlock className="h-44" />}
            </div>
          ) : totals.isError ? (
            <div className="hub-card flex flex-wrap items-center gap-3 p-5">
              <p role="alert" className="text-sm text-destructive">Couldn’t load milestones.</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void totals.refetch()}>Try again</Button>
            </div>
          ) : metrics.length === 0 ? (
            <EmptyState className="hub-card" icon={Target} title="No automatic milestones available" description="Milestones appear here when you have access to a tracked section." />
          ) : (
            <div className={cn("grid gap-3", !contributor && "sm:grid-cols-2")}>
              {metrics.map(({ metric, total }) => <MilestoneCard key={metric.id} metric={metric} total={total} />)}
            </div>
          )}
        </section>
        {!contributor && <TeamWins editor={winEditor} onEditorChange={setWinEditor} />}
      </div>
    </>
  );
}
