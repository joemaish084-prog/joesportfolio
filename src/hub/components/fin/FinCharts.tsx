import { useMemo } from "react";
import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek, subDays } from "date-fns";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "framer-motion";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { useKes } from "../../lib/privacy";
import { compactMoney } from "../../lib/money";
import type { DateRange, HistoryPoint, MonthPoint, Slice } from "../../lib/finCentre";
import { PrivateBlur } from "../privacy";

// Every chart here reads rows computed by lib/finCentre, so the picture and the
// numbers beside it can't disagree. All of them blur when amounts are hidden.

const IN = "var(--chart-in, #e65c00)";
const OUT = "var(--chart-out, #3366cc)";
const SLICE_COLORS = ["#e65c00", "#3366cc", "#14a37f", "#9b6bd6", "#d9a400", "#d6456a", "#7a8591"];

export function ChartEmpty({ children }: { children: string }) {
  return <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-border bg-secondary/20 px-6 text-center text-sm text-muted-foreground">{children}</div>;
}

export function CashFlowChart({ data }: { data: MonthPoint[] }) {
  const kes = useKes();
  const reduced = useReducedMotion();
  if (!data.some(d => d.income || d.expenses)) return <ChartEmpty>No money in or out in this period yet.</ChartEmpty>;
  return (
    <PrivateBlur>
      <ChartContainer config={{ income: { label: "Money in", color: IN }, expenses: { label: "Money out", color: OUT } }} className="!aspect-auto h-64 w-full" aria-label="Money in and money out by month">
        <BarChart accessibilityLayer data={data} margin={{ left: 0, right: 4, top: 8 }} barGap={4}>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} />
          <YAxis tickFormatter={compactMoney} tickLine={false} axisLine={false} width={44} fontSize={11} />
          <ChartTooltip cursor={{ fillOpacity: 0.06 }} content={<ChartTooltipContent formatter={(v, name, item) => (
            <div className="flex w-full justify-between gap-4"><span>{name === "income" ? "Money in" : "Money out"}</span><span className="hub-tabular font-medium">{kes(Number(v))}</span>
              {name === "expenses" && <span className="sr-only">Net {kes((item.payload as MonthPoint).net)}</span>}</div>)} />} />
          <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={!reduced} />
          <Bar dataKey="expenses" fill="var(--color-expenses)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={!reduced} />
        </BarChart>
      </ChartContainer>
    </PrivateBlur>
  );
}

export function BalanceChart({ data, label = "Balance", height = "h-64" }: { data: HistoryPoint[]; label?: string; height?: string }) {
  const kes = useKes();
  const reduced = useReducedMotion();
  const id = useMemo(() => `bal-${Math.random().toString(36).slice(2, 8)}`, []);
  if (data.length < 2) return <ChartEmpty>Not enough history to draw yet.</ChartEmpty>;
  return (
    <PrivateBlur>
      <ChartContainer config={{ value: { label, color: IN } }} className={cn("!aspect-auto w-full", height)} aria-label={`${label} over time`}>
        <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 4, top: 8 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={11} minTickGap={32} tickFormatter={(d: string) => format(parseISO(d), "d MMM")} />
          <YAxis tickFormatter={compactMoney} tickLine={false} axisLine={false} width={48} fontSize={11} domain={["auto", "auto"]} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => p?.[0] ? format(parseISO((p[0].payload as HistoryPoint).date), "EEE d MMM yyyy") : ""}
            formatter={v => <div className="flex w-full justify-between gap-4"><span>{label}</span><span className="hub-tabular font-medium">{kes(Number(v))}</span></div>} />} />
          <Area type="monotone" dataKey="value" stroke="var(--color-value)" strokeWidth={2} fill={`url(#${id})`} isAnimationActive={!reduced} />
        </AreaChart>
      </ChartContainer>
    </PrivateBlur>
  );
}

export function CategoryDonut({ slices }: { slices: Slice[] }) {
  const kes = useKes();
  const reduced = useReducedMotion();
  if (!slices.length) return <ChartEmpty>No spending in this period.</ChartEmpty>;
  const total = slices.reduce((s, x) => s + x.value, 0);
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[11rem_1fr]">
      <PrivateBlur quiet>
        <ChartContainer config={{ value: { label: "Spent" } }} className="mx-auto !aspect-square h-44 w-44" aria-label="Spending by category">
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent hideLabel formatter={(v, n) => <div className="flex w-full justify-between gap-4"><span>{n}</span><span className="hub-tabular font-medium">{kes(Number(v))}</span></div>} />} />
            <Pie data={slices} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={slices.length > 1 ? 3 : 0} stroke="none" isAnimationActive={!reduced}>
              {slices.map((s, i) => <Cell key={s.key} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />)}
            </Pie>
          </PieChart>
        </ChartContainer>
      </PrivateBlur>
      <ul className="space-y-2.5">
        {slices.map((s, i) => (
          <li key={s.key} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2"><i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SLICE_COLORS[i % SLICE_COLORS.length] }} /><span className="truncate">{s.name}</span></span>
            <span className="hub-tabular shrink-0 text-xs text-muted-foreground">{Math.round(s.share * 100)}% <span className="ml-2 text-sm font-medium text-foreground">{kes(s.value)}</span></span>
          </li>
        ))}
        <li className="border-t border-border/60 pt-2 text-xs text-muted-foreground">Total spent <span className="hub-tabular float-right font-medium text-foreground">{kes(total)}</span></li>
      </ul>
    </div>
  );
}

/** One square per day, darker = more spent. Weeks run left to right; scrolls sideways on phones. */
export function SpendHeatmap({ days, range }: { days: Record<string, number>; range: DateRange }) {
  const kes = useKes();
  const end = parseISO(range.to);
  const start = differenceInCalendarDays(end, parseISO(range.from)) > 7 * 26 ? subDays(end, 7 * 26 - 1) : parseISO(range.from);
  const gridStart = startOfWeek(start, { weekStartsOn: 1 });
  const weeks = Math.ceil((differenceInCalendarDays(end, gridStart) + 1) / 7);
  const max = Math.max(0, ...Object.values(days));
  const level = (v: number) => (!v || !max ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  const shade = ["bg-secondary", "bg-primary/20", "bg-primary/40", "bg-primary/65", "bg-primary"];
  if (!max) return <ChartEmpty>No spending logged in this period.</ChartEmpty>;
  return (
    <PrivateBlur>
      <div className="overflow-x-auto pb-1">
        <div className="flex w-max gap-[3px]" role="img" aria-label="Daily spending heatmap">
          {Array.from({ length: weeks }, (_, w) => (
            <div key={w} className="flex flex-col gap-[3px]">
              {Array.from({ length: 7 }, (_, d) => {
                const date = addDays(gridStart, w * 7 + d);
                const key = format(date, "yyyy-MM-dd");
                const outside = date < start || date > end;
                const v = days[key] ?? 0;
                return <span key={d} title={outside ? undefined : `${format(date, "EEE d MMM")}: ${v ? kes(v) : "nothing spent"}`}
                  className={cn("h-3.5 w-3.5 rounded-[3px] sm:h-4 sm:w-4", outside ? "opacity-0" : shade[level(v)])} />;
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>Biggest day: <span className="hub-tabular font-medium text-foreground">{kes(max)}</span></span>
        <span className="flex items-center gap-1">Less {shade.map(s => <i key={s} className={cn("h-3 w-3 rounded-[3px]", s)} />)} More</span>
      </div>
    </PrivateBlur>
  );
}
