import { useEffect, useState } from "react";
import { addMonths, differenceInCalendarDays, endOfMonth, format, parseISO } from "date-fns";
import { motion, useReducedMotion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Sparkles, Target } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useHubAuth } from "../../auth/HubAuthProvider";
import { useMonthlyTargets, useSaveMonthlyTarget } from "../../lib/achievements";
import { formatDate } from "../../lib/format";
import { Field, FormDialog, inputClass } from "../form";
import { EmptyState, SkeletonBlock } from "../ui";
import { AchievementProgress } from "./AchievementProgress";

const METRICS = [
  { id: "tasks", label: "Tasks completed" },
  { id: "onboarding", label: "Onboarding steps completed" },
  { id: "pipeline", label: "Deals won", hint: "Counts leads moved to Won since monthly tracking started." },
  { id: "documents", label: "Documents signed", hint: "Counts documents marked Signed since monthly tracking started." },
  { id: "reports", label: "Reports added" },
  { id: "finance", label: "Payments received" },
  { id: "achievements", label: "Team wins logged" },
] as const;

type Metric = typeof METRICS[number];
type TargetRow = { metric: Metric; total: number; target: number | null };
const MAX_TARGET = 1_000_000;
const monthFormat = new Intl.DateTimeFormat("en-KE", {
  timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit",
});

function hubToday() {
  const parts = Object.fromEntries(monthFormat.formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function TargetCelebration({ celebrationKey }: { celebrationKey: string | null }) {
  const reduceMotion = useReducedMotion();
  const [play, setPlay] = useState(false);

  useEffect(() => {
    if (!celebrationKey) return;
    try {
      if (localStorage.getItem(celebrationKey)) return;
      localStorage.setItem(celebrationKey, "1");
    } catch {
      // The reached badge remains visible when browser storage is unavailable.
      return;
    }
    if (!reduceMotion) setPlay(true);
  }, [celebrationKey, reduceMotion]);

  if (!play || reduceMotion) return null;
  return (
    <motion.span
      aria-hidden="true"
      className="pointer-events-none absolute -right-1 -top-3 text-primary"
      initial={{ opacity: 0, scale: 0.5, y: 5 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1.25, 1, 0.9], y: [5, -5, -9, -15] }}
      transition={{ duration: 0.8, times: [0, 0.28, 0.6, 1] }}
      onAnimationComplete={() => setPlay(false)}
    >
      <Sparkles className="size-6" />
    </motion.span>
  );
}

function TargetCard({ row, celebrationKey, onEdit }: {
  row: TargetRow & { target: number };
  celebrationKey: string | null;
  onEdit: () => void;
}) {
  const { metric, total, target } = row;
  const reached = total >= target;
  return (
    <article className={cn("flex min-w-0 flex-col rounded-2xl border p-4", reached ? "border-primary/20 bg-tint/55" : "bg-background")}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="pt-1 text-sm font-semibold">{metric.label}</h3>
        <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0 rounded-lg" aria-label={`Edit ${metric.label.toLowerCase()} target`} onClick={onEdit}>
          <Pencil className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
      <div className="my-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="hub-tabular text-2xl font-semibold tracking-tight">{total.toLocaleString()} <span className="text-sm font-medium text-muted-foreground">of {target.toLocaleString()}</span></p>
        {reached ? (
          <span className="relative inline-flex items-center gap-1 rounded-full bg-tint px-2 py-1 text-xs font-medium text-on-tint" role="status">
            <Check className="size-3" aria-hidden="true" />Target reached
            <TargetCelebration celebrationKey={celebrationKey} />
          </span>
        ) : (
          <p className="text-xs text-muted-foreground">{(target - total).toLocaleString()} to go</p>
        )}
      </div>
      <div className="mt-auto">
        <AchievementProgress total={total} target={target} label={`${metric.label} monthly target`} />
      </div>
    </article>
  );
}

function TargetDialog({ month, options, onClose }: { month: string; options: TargetRow[]; onClose: () => void }) {
  const save = useSaveMonthlyTarget(month);
  const [metricId, setMetricId] = useState<string>(options[0].metric.id);
  const [amount, setAmount] = useState(options[0].target?.toString() ?? "");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const row = options.find(({ metric }) => metric.id === metricId) ?? options[0];

  const persist = (target: number | null) => {
    if (save.isPending) return;
    setError(null);
    save.mutate({ metric: row.metric.id, target }, {
      onSuccess: () => {
        toast.success(target === null ? "Target removed" : "Target saved");
        onClose();
      },
      onError: () => {
        setConfirmRemove(false);
        setError("Couldn’t update this target. Try again.");
      },
    });
  };

  return (
    <>
      <FormDialog
        open
        onOpenChange={(open) => { if (!open && !save.isPending && !confirmRemove) onClose(); }}
        title={row.target === null ? "Set a monthly target" : "Edit monthly target"}
        description={`${formatDate(month, "MMMM yyyy")} · ${row.total.toLocaleString()} already counted`}
        pending={save.isPending}
        error={error}
        onSubmit={() => {
          const target = Number(amount);
          if (!Number.isInteger(target) || target < 1 || target > MAX_TARGET) {
            setError("Enter a whole number between 1 and 1,000,000.");
            return;
          }
          persist(target);
        }}
        footerExtra={row.target !== null && (
          <Button type="button" variant="ghost" className="text-destructive" disabled={save.isPending} onClick={() => setConfirmRemove(true)}>Remove target</Button>
        )}
      >
        {options.length > 1 ? (
          <Field label="Activity" htmlFor="monthly-target-metric">
            <Select value={metricId} onValueChange={setMetricId}>
              <SelectTrigger className={inputClass} id="monthly-target-metric"><SelectValue /></SelectTrigger>
              <SelectContent>
                {options.map(({ metric }) => <SelectItem key={metric.id} value={metric.id}>{metric.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        ) : <p className="text-sm font-medium">{row.metric.label}</p>}
        <Field label="Target count" htmlFor="monthly-target-count" hint={"hint" in row.metric ? row.metric.hint : undefined}>
          <Input id="monthly-target-count" className={inputClass} type="number" inputMode="numeric" min={1} max={MAX_TARGET} step={1} required placeholder="10" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
      </FormDialog>
      <AlertDialog open={confirmRemove} onOpenChange={(open) => { if (!save.isPending) setConfirmRemove(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this target?</AlertDialogTitle>
            <AlertDialogDescription>The {row.metric.label.toLowerCase()} target for {formatDate(month, "MMMM yyyy")} will be removed.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={save.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={save.isPending} onClick={(event) => { event.preventDefault(); persist(null); }}>Remove target</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function MonthlyTargets() {
  const { session } = useHubAuth();
  const today = hubToday();
  const currentMonth = `${today.slice(0, 7)}-01`;
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [editor, setEditor] = useState<TargetRow[] | null>(null);
  const month = selectedMonth ?? currentMonth;
  const progress = useMonthlyTargets(month);
  const rows = METRICS.flatMap((metric) => {
    const row = progress.data?.find((item) => item.metric === metric.id);
    return row ? [{ metric, total: row.total, target: row.target }] : [];
  });
  const targets = rows.filter((row): row is TargetRow & { target: number } => row.target !== null);
  const openMetrics = rows.filter((row) => row.target === null);
  const daysLeft = differenceInCalendarDays(endOfMonth(parseISO(month)), parseISO(today));
  const timing = month !== currentMonth ? (month < currentMonth ? "Month ended" : "Upcoming") :
    daysLeft === 0 ? "Last day today" : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`;

  const moveMonth = (direction: number) => {
    setSelectedMonth(format(addMonths(parseISO(month), direction), "yyyy-MM-01"));
  };

  return (
    <section className="hub-card mb-6 p-4 md:p-6" aria-labelledby="monthly-targets-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tint text-on-tint"><Target className="size-5" aria-hidden="true" /></span>
          <div>
            <h2 id="monthly-targets-title" className="text-lg font-semibold">Monthly targets</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Pick a number to aim for. Progress updates from Hub activity.</p>
          </div>
        </div>
        {openMetrics.length > 0 && (
          <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => setEditor(openMetrics)}>
            <Plus className="mr-1 size-4" aria-hidden="true" />Set target
          </Button>
        )}
      </header>
      <div className="mb-3 mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <div className="flex items-center gap-1.5">
          <Button type="button" size="icon" variant="ghost" className="size-8" aria-label="Previous month" disabled={month === "0001-01-01"} onClick={() => moveMonth(-1)}><ChevronLeft className="size-4" aria-hidden="true" /></Button>
          <p className="min-w-28 text-center text-sm font-semibold" aria-live="polite">{formatDate(month, "MMMM yyyy")}</p>
          <Button type="button" size="icon" variant="ghost" className="size-8" aria-label="Next month" disabled={month === "9999-12-01"} onClick={() => moveMonth(1)}><ChevronRight className="size-4" aria-hidden="true" /></Button>
          {month !== currentMonth && <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedMonth(null)}>This month</Button>}
        </div>
        <p className="text-xs text-muted-foreground">{timing}</p>
      </div>
      {progress.isPending ? (
        <div role="status"><span className="sr-only">Loading monthly targets</span><SkeletonBlock className="h-24" /></div>
      ) : progress.isError ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-destructive">Couldn’t load monthly targets.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void progress.refetch()}>Try again</Button>
        </div>
      ) : targets.length === 0 ? (
        <EmptyState className="rounded-2xl border border-dashed py-6" icon={Target} title="No targets set for this month" description="Start with one result you want the team to focus on." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {targets.map((row) => (
            <TargetCard
              key={`${month}-${row.metric.id}`}
              row={row}
              celebrationKey={month === currentMonth && session ? `hub-target-reached:${session.user.id}:${month}:${row.metric.id}` : null}
              onEdit={() => setEditor([row])}
            />
          ))}
        </div>
      )}
      {editor && <TargetDialog month={month} options={editor} onClose={() => setEditor(null)} />}
    </section>
  );
}
