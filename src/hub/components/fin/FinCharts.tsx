import { useId } from "react";
import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek, subDays } from "date-fns";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "framer-motion";
import { ChartNoAxesColumn, type LucideIcon } from "lucide-react";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { useKes, usePrivacy } from "../../lib/privacy";
import { compactMoney } from "../../lib/money";
import type { DateRange, HistoryPoint, MonthPoint, Slice } from "../../lib/finCentre";
import { Money, PrivateBlur } from "../privacy";

const IN = "var(--fin-flow-in)";
const OUT = "var(--fin-flow-out)";
const GRID = "var(--fin-chart-grid)";
const SLICE_COLORS = [IN, OUT, "var(--fin-savings)", "#9a70b3", "#b58232", "#af5476", "#7f8289"];
const HEAT_COLORS = ["hsl(var(--secondary))", "var(--fin-spend-low)", "var(--fin-spend-medium)", "var(--fin-spend-high)", "var(--fin-spend-peak)"];
const AXIS = { tickLine: false, axisLine: false, fontSize: 11, tickMargin: 7 } as const;
const MARGIN = { top: 10, right: 12, bottom: 0, left: 0 };
const TOOLTIP = "rounded-xl border-border bg-popover p-3 text-popover-foreground";

function ChartEmpty({ icon: Icon = ChartNoAxesColumn, children }: { icon?: LucideIcon; children: string }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/25 px-4 text-center text-sm text-muted-foreground">
      <Icon className="size-5" aria-hidden />{children}
    </div>
  );
}

function Swatch({ color }: { color: string }) {
  return <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: color }} />;
}

export function CashFlowChart({ data }: { data: MonthPoint[] }) {
  const { hidden } = usePrivacy();
  const reduced = useReducedMotion();
  if (!data.some(d => d.income || d.expenses)) return <ChartEmpty>No income or spending in this date range.</ChartEmpty>;
  return (
    <div className="fin-chart min-w-0">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><Swatch color={IN} />Money in</span>
        <span className="flex items-center gap-1.5"><Swatch color={OUT} />Money out</span>
        <span className="ml-auto">KES</span>
      </div>
      <PrivateBlur>
        <ChartContainer config={{ income: { label: "Money in", color: IN }, expenses: { label: "Money out", color: OUT } }}
          className="!aspect-auto h-56 w-full" aria-label="Money in and money out by month"
        >
          <BarChart accessibilityLayer={!hidden} data={data} margin={MARGIN} barGap={4} barSize={data.length <= 4 ? 22 : undefined}>
            <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 4" />
            <XAxis {...AXIS} dataKey="month" minTickGap={18} />
            <YAxis {...AXIS} tickFormatter={hidden ? () => "•••" : compactMoney} width={49} tickCount={5} />
            <ChartTooltip cursor={{ fillOpacity: 0.3 }} content={<ChartTooltipContent className={TOOLTIP} formatter={(value, name) => (
              <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <span className="flex items-center gap-1.5"><Swatch color={name === "income" ? IN : OUT} />{name === "income" ? "Money in" : "Money out"}</span>
                <Money className="font-semibold" value={Number(value)} />
              </div>
            )} />} />
            <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={!reduced} />
            <Bar dataKey="expenses" fill="var(--color-expenses)" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={!reduced} />
          </BarChart>
        </ChartContainer>
      </PrivateBlur>
    </div>
  );
}

export function BalanceChart({ data, label = "Balance", height = "h-56" }: { data: HistoryPoint[]; label?: string; height?: string }) {
  const id = useId();
  const { hidden } = usePrivacy();
  const reduced = useReducedMotion();
  if (data.length < 2) return <ChartEmpty>Choose a longer date range to see balance history.</ChartEmpty>;
  return (
    <div className="fin-chart min-w-0">
      <p className="mb-2 text-right text-xs text-muted-foreground">KES</p>
      <PrivateBlur>
        <ChartContainer config={{ value: { label, color: IN } }} className={cn("!aspect-auto w-full", height)} aria-label={`${label} over time`}>
          <AreaChart accessibilityLayer={!hidden} data={data} margin={MARGIN}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0.025} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 4" />
            <XAxis {...AXIS} dataKey="date" minTickGap={24} tickFormatter={(date: string) => format(parseISO(date), "d MMM")} />
            <YAxis {...AXIS} tickFormatter={hidden ? () => "•••" : compactMoney} width={55} tickCount={5} domain={["auto", "auto"]} />
            <ChartTooltip content={<ChartTooltipContent className={TOOLTIP}
              labelFormatter={(_, payload) => payload?.[0] ? format(parseISO((payload[0].payload as HistoryPoint).date), "EEE d MMM yyyy") : ""}
              formatter={value => <div className="flex w-full items-center justify-between gap-4"><span>{label}</span><Money className="font-semibold" value={Number(value)} /></div>}
            />} />
            <Area type="linear" dataKey="value" stroke="var(--color-value)" strokeWidth={2.25} fill={`url(#${id})`} isAnimationActive={!reduced} />
          </AreaChart>
        </ChartContainer>
      </PrivateBlur>
    </div>
  );
}

export function CategoryDonut({ slices }: { slices: Slice[] }) {
  const { hidden } = usePrivacy();
  const reduced = useReducedMotion();
  if (!slices.length) return <ChartEmpty>No spending in this date range.</ChartEmpty>;
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  return (
    <div className="fin-chart fin-category-chart">
      <div className="fin-category-layout grid items-center gap-4">
        <div className="relative mx-auto w-44">
          <PrivateBlur quiet>
            <ChartContainer config={{ value: { label: "Spent" } }} className="!aspect-square h-44 w-full" aria-label="Spending by category">
              <PieChart>
                <ChartTooltip wrapperStyle={{ zIndex: 1 }} content={<ChartTooltipContent hideLabel className={TOOLTIP}
                  formatter={(value, name) => <div className="flex w-full items-center justify-between gap-4"><span>{name}</span><Money className="font-semibold" value={Number(value)} /></div>}
                />} />
                <Pie data={slices} dataKey="value" nameKey="name" innerRadius={65} outerRadius={83}
                  paddingAngle={slices.length > 1 ? 3 : 0} stroke="none" isAnimationActive={!reduced}
                >
                  {slices.map((slice, i) => <Cell key={slice.key} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />)}
                </Pie>
              </PieChart>
            </ChartContainer>
          </PrivateBlur>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-7 text-center">
            <span className="text-xs text-muted-foreground">Total spent</span>
            <Money value={total} className="fin-amount mt-0.5 text-sm font-semibold tracking-tight" />
          </div>
        </div>
        <ul className="min-w-0 divide-y divide-border/70">
          {slices.map((slice, i) => (
            <li key={slice.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2"><Swatch color={SLICE_COLORS[i % SLICE_COLORS.length]} /><span className="break-words [overflow-wrap:anywhere]">{slice.name}</span></span>
              <span className="text-right">
                <Money className="block font-medium" value={slice.value} />
                {!hidden && <span className="hub-tabular block text-xs text-muted-foreground">{Math.round(slice.share * 100)}%</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function SpendHeatmap({ days, range }: { days: Record<string, number>; range: DateRange }) {
  const kes = useKes();
  const { hidden } = usePrivacy();
  const end = parseISO(range.to);
  const capped = differenceInCalendarDays(end, parseISO(range.from)) > 7 * 26;
  const start = capped ? subDays(end, 7 * 26 - 1) : parseISO(range.from);
  const gridStart = startOfWeek(start, { weekStartsOn: 1 });
  const weeks = Math.ceil((differenceInCalendarDays(end, gridStart) + 1) / 7);
  const max = Math.max(0, ...Object.values(days));
  const level = (value: number) => value > 0 ? Math.min(4, Math.ceil((value / max) * 4)) : 0;
  if (!max) return <ChartEmpty>No daily spending to show in this date range.</ChartEmpty>;
  return (
    <div className="fin-chart min-w-0">
      <PrivateBlur>
        <div className="flex items-start gap-2">
          <div className="grid w-6 shrink-0 grid-rows-7 self-stretch text-[10px] text-muted-foreground" aria-hidden>
            {["Mon", "", "Wed", "", "Fri", "", "Sun"].map((label, index) => <span key={index} className="flex items-center">{label}</span>)}
          </div>
          <div className="grid w-full min-w-0 gap-0.5 sm:gap-[3px]"
            style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))`, maxWidth: weeks * 27 }}
            role="img" aria-label={`Daily spending from ${format(start, "d MMM yyyy")} to ${format(end, "d MMM yyyy")}. Stronger colour indicates more spending.`}
          >
            {Array.from({ length: weeks }, (_, week) => (
              <div key={week} className="grid min-w-0 gap-0.5 sm:gap-[3px]">
                {Array.from({ length: 7 }, (_, weekday) => {
                  const date = addDays(gridStart, week * 7 + weekday);
                  const outside = date < start || date > end;
                  const value = days[format(date, "yyyy-MM-dd")] ?? 0;
                  return <span key={weekday} title={hidden || outside ? undefined : `${format(date, "EEE d MMM")}: ${value ? kes(value) : "nothing spent"}`}
                    className="aspect-square rounded-[3px]" style={{ backgroundColor: outside ? "transparent" : HEAT_COLORS[level(value)] }} />;
                })}
              </div>
            ))}
          </div>
        </div>
      </PrivateBlur>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span>Biggest day{capped ? " in range" : ""} <Money className="font-semibold text-foreground" value={max} /></span>
        <span className="flex items-center gap-1">None {HEAT_COLORS.map(color => <Swatch key={color} color={color} />)} More</span>
      </div>
      {capped && <p className="mt-2 text-xs text-muted-foreground">Showing the last 26 weeks of the selected range.</p>}
    </div>
  );
}
