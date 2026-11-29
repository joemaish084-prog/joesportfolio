import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, Calendar, Check, ChevronDown, ChevronRight, Link2, MessageCircle, RotateCcw } from "lucide-react";
import { Seo } from "@/components/Seo";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { calculatorHead } from "@/seo/pageHeads";
import { blogPosts, type BlogPost } from "@/data/blogPosts";
import {
  CALCULATOR_FAQS,
  CALCULATOR_INTRO,
  CALCULATOR_METHOD,
  CALCULATOR_READING,
  CALCULATOR_TITLE,
} from "@/data/adCalculatorContent";
import {
  DEFAULT_INPUTS,
  LIMITS,
  MANAGEMENT_FEE,
  META_DAILY_FLOOR,
  PLATFORM_LABEL,
  calculate,
  calculateSalesTargets,
  formatKes,
  inputsFromSearch,
  inputsToSearch,
  type CalcInputs,
  type Platform,
} from "@/lib/adCalculator";
import { CALENDLY_URL, WHATSAPP_NUMBER } from "@/lib/chatLead";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";

const PLATFORM_OPTIONS: { value: Platform; label: string }[] = [
  { value: "meta", label: "Facebook & Instagram" },
  { value: "google", label: "Google Ads" },
  { value: "both", label: "Both" },
];

type NumberKey = keyof typeof LIMITS;
type NumberDrafts = Partial<Record<NumberKey, string>>;

const PLAN_LIMITS = {
  planBudget: { min: 1, max: LIMITS.budget.max },
  planSale: { min: 1, max: LIMITS.saleValue.max },
  planCost: { min: 0, max: LIMITS.saleValue.max },
} as const;
type PlanKey = keyof typeof PLAN_LIMITS;
type FieldKey = NumberKey | PlanKey;
const FIELD_LIMITS = { ...LIMITS, ...PLAN_LIMITS };
const PLAN_QUERY = { planBudget: "budget", planSale: "sale", planCost: "cost" } as const;
const PLAN_KEYS = Object.keys(PLAN_QUERY) as PlanKey[];
const NUMBER_KEYS = Object.keys(LIMITS) as NumberKey[];
const FORECAST_QUERY = Array.from(new URLSearchParams(inputsToSearch(DEFAULT_INPUTS)).keys());
const inputFormat = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 20 });
const estimateFormat = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 1 });
const formatEstimate = (n: number) => (n > 0 && n < 0.1 ? "<0.1" : estimateFormat.format(n));

function readNumber(field: FieldKey, text: string): number | null {
  const { min, max } = FIELD_LIMITS[field];
  const value = text.trim();
  if (!/^(?:\d+|\d{1,3}(?:[, ]\d{3})+)(?:\.\d*)?$/.test(value)) return null;
  const plainValue = value.replace(/[, ]/g, "");
  if (field in PLAN_LIMITS && (plainValue.split(".")[1]?.length ?? 0) > 2) return null;
  const number = Number(plainValue);
  return number >= min && number <= max ? number : null;
}

function NumberField<Field extends FieldKey>({
  field,
  label,
  value,
  draft,
  onChange,
  onBlur,
  unit,
  hint,
  allowEmpty = false,
}: {
  field: Field;
  label: string;
  value: number | null;
  draft?: string;
  onChange: (field: Field, text: string) => void;
  onBlur: (field: Field) => void;
  unit?: "KES" | "%";
  hint: string;
  allowEmpty?: boolean;
}) {
  const [showValidation, setShowValidation] = useState(false);
  const id = `calc-${field}`;
  const isInvalid = (text: string) => !(allowEmpty && text.trim() === "") && readNumber(field, text) === null;
  const showError = showValidation && draft !== undefined && isInvalid(draft);
  const { min, max } = FIELD_LIMITS[field];

  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="text-sm font-semibold">{label}</Label>
      <div className={cn(
        "mt-1.5 flex items-center rounded-lg border bg-background focus-within:ring-2 focus-within:ring-ring",
        showError ? "border-red-600 dark:border-red-400" : "border-input",
      )}>
        {unit === "KES" && <span aria-hidden="true" className="pl-3 text-sm text-muted-foreground">KES</span>}
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          aria-describedby={showError ? `${id}-error ${id}-hint` : `${id}-hint`}
          aria-invalid={showError || undefined}
          className="min-h-12 w-full min-w-0 rounded-lg bg-transparent px-3 text-base font-semibold tabular-nums !scroll-mt-40 focus-visible:!outline-none"
          value={draft ?? (value === null ? "" : inputFormat.format(value))}
          onFocus={(e) => {
            if (!showError) e.currentTarget.select();
          }}
          onChange={(e) => {
            const text = e.target.value;
            if (!isInvalid(text)) setShowValidation(false);
            onChange(field, text);
          }}
          onBlur={() => {
            setShowValidation(draft !== undefined && isInvalid(draft));
            onBlur(field);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur();
          }}
        />
        {unit === "%" && <span aria-hidden="true" className="pr-3 text-sm text-muted-foreground">{unit}</span>}
      </div>
      {showError && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-700 dark:text-red-300">
          Enter a number between {inputFormat.format(min)} and {inputFormat.format(max)}.
          {field in PLAN_LIMITS ? " Use up to two decimal places." : ""}
        </p>
      )}
      <p id={`${id}-hint`} className="mt-1.5 text-sm leading-snug text-muted-foreground">
        {unit && <span className="sr-only">{unit === "KES" ? "In Kenyan shillings. " : "As a percentage. "}</span>}
        {hint}
      </p>
    </div>
  );
}

function ResultLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

const VERDICT_STYLE = {
  profitable: {
    box: "border-emerald-500/40 bg-emerald-500/10",
    text: "text-emerald-800 dark:text-emerald-300",
    title: "Sales are projected to cover your ad costs",
  },
  thin: {
    box: "border-amber-500/40 bg-amber-500/10",
    text: "text-amber-900 dark:text-amber-300",
    title: "Close to break-even",
  },
  losing: {
    box: "border-red-500/40 bg-red-500/10",
    text: "text-red-800 dark:text-red-300",
    title: "Ad costs are projected to exceed profit from sales",
  },
} as const;

function useCalculatorShare() {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number>();

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const copyLink = async (query: string) => {
    const url = `${window.location.origin}${window.location.pathname}?${query}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", url);
    }
    track("calculator_share");
  };

  return { copied, copyLink, clearCopied: () => setCopied(false) };
}

type PlanFields = Record<PlanKey, string>;

const PLAN_EXAMPLE: PlanFields = { planBudget: "45,000", planSale: "8,000", planCost: "4,000" };
const formatAmount = (amount: number) => `KES ${inputFormat.format(amount)}`;

function planSearch(fields: PlanFields) {
  const params = new URLSearchParams({ mode: "targets" });
  for (const field of PLAN_KEYS) {
    const amount = readNumber(field, fields[field]);
    if (amount !== null) params.set(PLAN_QUERY[field], String(amount));
  }
  return params;
}

function BudgetTargets() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [fields, setFields] = useState<PlanFields>(() => {
    const read = (field: PlanKey) => {
      const amount = readNumber(field, searchParams.get(PLAN_QUERY[field]) ?? "");
      return amount === null ? "" : inputFormat.format(amount);
    };
    return { planBudget: read("planBudget"), planSale: read("planSale"), planCost: read("planCost") };
  });
  const [showExample, setShowExample] = useState(false);
  const [showCost, setShowCost] = useState(() => fields.planCost !== "");
  const { copied, copyLink, clearCopied } = useCalculatorShare();
  const interacted = useRef(false);
  const budget = readNumber("planBudget", fields.planBudget);
  const sale = readNumber("planSale", fields.planSale);
  const cost = readNumber("planCost", fields.planCost);
  const invalid = PLAN_KEYS.some((field) => fields[field].trim() !== "" && readNumber(field, fields[field]) === null);
  const targets = !invalid && budget !== null && sale !== null ? calculateSalesTargets(budget, sale, cost) : null;

  const savePlan = (values: PlanFields) => {
    const serialized = planSearch(values);
    const next = new URLSearchParams(searchParams);
    for (const key of Object.values(PLAN_QUERY)) {
      const value = serialized.get(key);
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  };

  const trackPlanUse = () => {
    if (interacted.current) return;
    interacted.current = true;
    track("calculator_used", { mode: "targets" });
  };

  const changeField = (field: PlanKey, text: string) => {
    setFields((previous) => ({ ...previous, [field]: text }));
    setShowExample(false);
    clearCopied();
    if (readNumber(field, text) !== null) trackPlanUse();
  };

  const commitField = (field: PlanKey) => {
    const amount = readNumber(field, fields[field]);
    if (amount === null && fields[field].trim() !== "") return;
    const next = { ...fields, [field]: amount === null ? "" : inputFormat.format(amount) };
    setFields(next);
    savePlan(next);
  };

  const loadExample = () => {
    setFields(PLAN_EXAMPLE);
    setShowExample(true);
    setShowCost(true);
    clearCopied();
    savePlan(PLAN_EXAMPLE);
    trackPlanUse();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <section aria-labelledby="plan-inputs" className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 id="plan-inputs" className="font-display text-xl font-semibold sm:text-2xl">Your numbers</h2>
          <Button type="button" variant="ghost" onClick={loadExample} disabled={showExample} className="h-11 px-2 text-primary">
            {showExample ? "Example loaded" : "Try an example"}
          </Button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <NumberField
            field="planBudget"
            label="Monthly ad budget"
            unit="KES"
            value={budget}
            draft={fields.planBudget}
            onChange={changeField}
            onBlur={commitField}
            hint="How much you plan to spend on ads in a month."
            allowEmpty
          />
          <NumberField
            field="planSale"
            label="What a typical sale brings in"
            unit="KES"
            value={sale}
            draft={fields.planSale}
            onChange={changeField}
            onBlur={commitField}
            hint="What a customer pays for one order or booking."
            allowEmpty
          />
        </div>
        <details
          open={showCost}
          onToggle={(event) => setShowCost(event.currentTarget.open)}
          className="group mt-4 border-t border-border"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-sm py-2 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
            {cost === null ? "Add product or service costs (optional)" : `Cost per sale before ads · ${formatAmount(cost)}`}
            <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <NumberField
            field="planCost"
            label="What a sale costs you to deliver"
            unit="KES"
            value={cost}
            draft={fields.planCost}
            onChange={changeField}
            onBlur={commitField}
            hint="Include the product, labour or delivery costs you pay for that sale."
            allowEmpty
          />
        </details>
      </section>

      <section aria-labelledby="plan-results" className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <h2 id="plan-results" className="font-display text-xl font-semibold sm:text-2xl">Your sales target</h2>
        <div role="status" className="mt-3">
          {targets ? (
            <>
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                <p className="text-sm font-medium text-muted-foreground">
                  {targets.breakEven ? "Monthly sales to cover your ad spend and fulfilment" : "Monthly sales to match your ad budget in revenue"}
                </p>
                <p className="mt-1 break-words font-display text-3xl font-bold tabular-nums">
                  {inputFormat.format(targets.breakEven?.sales ?? targets.salesToMatchSpend)}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {targets.breakEven
                    ? `Each sale leaves ${formatAmount(targets.breakEven.maxAdCostPerSale)} after fulfilment.`
                    : `These sales would bring in ${formatAmount(targets.revenueFromTarget)} before fulfilment costs.`}
                </p>
              </div>
              {targets.breakEven ? (
                <div className="mt-3 rounded-xl border border-border p-4">
                  <p className="text-sm text-muted-foreground">Most you can spend on ads to get one sale</p>
                  <p className="mt-1 font-display text-xl font-semibold tabular-nums">{formatAmount(targets.breakEven.maxAdCostPerSale)}</p>
                </div>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {cost === null
                    ? "Add your fulfilment cost if you want to see how many sales cover both fulfilment and ads."
                    : "Your fulfilment cost uses up the full sale amount or more. Each sale needs money left over to pay for ads."}
                </p>
              )}
              <p className="mt-3 text-sm text-muted-foreground">Use this target to judge how your campaign performs once it runs.</p>
            </>
          ) : (
            <p className="rounded-xl border border-border bg-background/50 p-4 text-sm leading-relaxed text-muted-foreground">
              {invalid
                ? "Check the amounts you've entered to update your target."
                : "Enter a monthly ad budget and the value of a typical sale to see your target."}
            </p>
          )}
        </div>
        {targets && (
          <Button type="button" variant="ghost" onClick={() => copyLink(planSearch(fields).toString())} className="mt-2 h-11 px-2 text-primary">
            {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
            {copied ? "Link copied" : "Copy budget plan link"}
          </Button>
        )}
        <span role="status" className="sr-only">{copied ? "Budget plan link copied." : ""}</span>
      </section>
    </div>
  );
}

const ForecastCalculator = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [inputs, setInputs] = useState<CalcInputs>(() => inputsFromSearch(searchParams));
  const [drafts, setDrafts] = useState<NumberDrafts>({});
  const { copied, copyLink, clearCopied } = useCalculatorShare();
  const interacted = useRef(false);
  const result = calculate(inputs);
  const invalidField = NUMBER_KEYS.find((field) => {
    const draft = drafts[field];
    return draft !== undefined && readNumber(field, draft) === null;
  });
  const isExample = inputsToSearch(inputs) === inputsToSearch(DEFAULT_INPUTS);

  const saveScenario = (scenario: CalcInputs) => {
    const serialized = inputsToSearch(scenario);
    if (serialized === inputsToSearch(inputsFromSearch(searchParams))) return;
    const next = new URLSearchParams(searchParams);
    new URLSearchParams(serialized).forEach((value, key) => next.set(key, value));
    setSearchParams(next, { replace: true });
  };

  const update = (patch: Partial<CalcInputs>, save = true) => {
    const next = { ...inputs, ...patch };
    setInputs(next);
    clearCopied();
    if (save) saveScenario(next);
    if (!interacted.current) {
      interacted.current = true;
      track("calculator_used", { platform: next.platform });
    }
  };

  const changeNumber = (field: NumberKey, text: string) => {
    setDrafts((previous) => ({ ...previous, [field]: text }));
    const number = readNumber(field, text);
    if (number !== null && number !== inputs[field]) update({ [field]: number }, false);
  };

  const commitNumber = (field: NumberKey) => {
    const draft = drafts[field];
    if (draft === undefined || readNumber(field, draft) === null) return;
    setDrafts((previous) => ({ ...previous, [field]: undefined }));
    saveScenario(inputs);
  };

  const resetExample = () => {
    setDrafts({});
    update(DEFAULT_INPUTS);
  };

  const goTo = (id: string) => {
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  };

  const whatsappText = [
    "Hi Joseph! I used your ad budget calculator.",
    `Platform: ${PLATFORM_LABEL[inputs.platform]}`,
    `Monthly ad budget: ${formatKes(inputs.budget)}`,
    `Cost per lead: ${formatKes(inputs.costPerLead)}`,
    `1 in ${inputs.leadsPerSale} leads buys, average sale ${formatKes(inputs.saleValue)}`,
    `Estimated net: ${formatKes(result.net)}/month`,
    "Can we talk about a plan for these numbers?",
  ].join("\n");
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappText)}`;

  const verdict = VERDICT_STYLE[result.verdict];
  const netLabel = result.net < 0 ? "Estimated monthly loss" : "Estimated monthly profit";
  const netAmount = formatKes(Math.abs(result.net));
  const breakEvenCpl = Math.floor(result.breakEvenCpl * 100) / 100;
  const belowFloor = result.metaDailySpend !== null && result.metaDailySpend < META_DAILY_FLOOR;
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <section aria-labelledby="calc-inputs" className="min-w-0">
        <div className="sticky top-14 z-20 mb-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2 shadow-sm lg:hidden">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{invalidField ? "Last valid estimate" : netLabel}</p>
            <p className={cn("break-words font-display text-lg font-bold leading-tight tabular-nums", verdict.text)}>
              {netAmount}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="h-11 shrink-0 px-2 text-primary"
            onClick={() => goTo(invalidField ? `calc-${invalidField}` : "calc-results")}
          >
            {invalidField ? "Check inputs" : "View results"}
            <ArrowDown aria-hidden="true" />
          </Button>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h2 id="calc-inputs" tabIndex={-1} className="!scroll-mt-40 font-display text-xl font-semibold sm:text-2xl">
              Your numbers
            </h2>
            <Button
              type="button"
              variant="ghost"
              className="h-11 px-1.5 text-muted-foreground hover:text-foreground"
              disabled={isExample && !invalidField}
              onClick={resetExample}
            >
              <RotateCcw aria-hidden="true" /> Reset to example
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            {isExample ? "These are example figures. Replace them with numbers from your own ads." : "Edit any figure to update your estimate."}
          </p>

          <fieldset className="mt-6 min-w-0 space-y-4">
            <legend className="font-display text-base font-semibold text-primary">Ad campaign</legend>
            <fieldset className="min-w-0">
              <legend className="text-sm font-semibold">Ad platform</legend>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {PLATFORM_OPTIONS.map(({ value, label }) => (
                  <label key={value} className="relative cursor-pointer">
                    <input
                      type="radio"
                      name="calc-platform"
                      value={value}
                      className="peer sr-only"
                      checked={inputs.platform === value}
                      onChange={() => update({ platform: value })}
                    />
                    <span className="flex h-full min-h-12 items-center justify-center rounded-lg border border-input bg-background px-2 py-2 text-center text-sm font-medium leading-snug hover:border-primary/60 peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:font-semibold peer-checked:text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                      {label}
                    </span>
                  </label>
                ))}
              </div>
              {inputs.platform === "both" && (
                <p className="mt-1.5 text-sm text-muted-foreground">The estimate splits spending evenly between platforms.</p>
              )}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                field="budget"
                label="Monthly ad budget"
                unit="KES"
                value={inputs.budget}
                draft={drafts.budget}
                onChange={changeNumber}
                onBlur={commitNumber}
                hint={`About ${formatKes(inputs.budget / 30)} a day in ad spend.`}
              />
              <NumberField
                field="costPerLead"
                label="Cost per enquiry"
                unit="KES"
                value={inputs.costPerLead}
                draft={drafts.costPerLead}
                onChange={changeNumber}
                onBlur={commitNumber}
                hint="What you pay for a call, form or message. Use an estimate if unsure."
              />
            </div>

            <div className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
              <div>
                <Label htmlFor="calc-fee" className="cursor-pointer text-sm font-semibold">
                  Include ad management fee
                </Label>
                <p id="calc-fee-hint" className="mt-0.5 text-sm leading-snug text-muted-foreground">
                  From {formatKes(MANAGEMENT_FEE[inputs.platform])} per month
                </p>
              </div>
              <Switch
                id="calc-fee"
                aria-describedby="calc-fee-hint"
                checked={inputs.includeFee}
                onCheckedChange={(includeFee) => update({ includeFee })}
                className="relative after:absolute after:-inset-y-3 after:inset-x-0 after:content-['']"
              />
            </div>
          </fieldset>

          <div className="my-5 border-t border-border" />

          <fieldset className="min-w-0">
            <legend className="font-display text-base font-semibold text-primary">Your sales</legend>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <NumberField
                field="leadsPerSale"
                label="Enquiries per sale"
                value={inputs.leadsPerSale}
                draft={drafts.leadsPerSale}
                onChange={changeNumber}
                onBlur={commitNumber}
                hint={`About 1 sale for every ${inputFormat.format(inputs.leadsPerSale)} enquiries.`}
              />
              <NumberField
                field="saleValue"
                label="Average sale"
                unit="KES"
                value={inputs.saleValue}
                draft={drafts.saleValue}
                onChange={changeNumber}
                onBlur={commitNumber}
                hint="What a customer usually spends on one purchase."
              />
              <NumberField
                field="marginPct"
                label="Profit margin before ads"
                unit="%"
                value={inputs.marginPct}
                draft={drafts.marginPct}
                onChange={changeNumber}
                onBlur={commitNumber}
                hint="The share you keep after delivering the product or service."
              />
            </div>
          </fieldset>
        </div>
      </section>

      <section aria-labelledby="calc-results" className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6 lg:sticky lg:top-20">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="calc-results" tabIndex={-1} className="scroll-mt-20 font-display text-2xl font-semibold">
            Your estimate
          </h2>
          <Button
            type="button"
            variant="ghost"
            className="h-11 px-2 text-primary lg:hidden"
            onClick={() => goTo(invalidField ? `calc-${invalidField}` : "calc-inputs")}
          >
            Edit numbers
          </Button>
        </div>

        <div className={cn("mt-3 rounded-xl border p-4 sm:p-5", verdict.box)}>
          <p className="text-sm font-medium text-muted-foreground">
            {invalidField ? `Last valid estimate · ${netLabel.toLowerCase()}` : netLabel}
          </p>
          <p className={cn("mt-1 break-words font-display text-3xl font-bold tabular-nums sm:text-4xl", verdict.text)}>
            {netAmount}
          </p>
          <p className={cn("mt-1 text-sm font-medium", verdict.text)}>{verdict.title}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            After {formatKes(inputs.budget)} in ad spend
            {result.fee > 0 ? ` and ${formatKes(result.fee)} in management fees` : ""}.
          </p>
        </div>

        <p role="status" className={cn(invalidField ? "mt-3 text-sm text-red-700 dark:text-red-300" : "sr-only")}>
          {invalidField ? "Enter a valid value to update your estimate." : `${netLabel}: ${netAmount}.`}
        </p>

        <dl className="mt-4 grid grid-cols-2 divide-x divide-border rounded-xl border border-border">
          <div className="min-w-0 p-3 sm:px-4">
            <dt className="text-sm text-muted-foreground">Enquiries per month</dt>
            <dd className="mt-0.5 break-words font-display text-xl font-semibold tabular-nums">{formatEstimate(result.leads)}</dd>
          </div>
          <div className="min-w-0 p-3 sm:px-4">
            <dt className="text-sm text-muted-foreground">Sales per month</dt>
            <dd className="mt-0.5 break-words font-display text-xl font-semibold tabular-nums">{formatEstimate(result.sales)}</dd>
          </div>
        </dl>

        <div className="mt-4 rounded-xl border border-border p-4">
          <h3 className="text-sm font-semibold">What you can afford per enquiry</h3>
          <p className="mt-1 break-words font-display text-xl font-semibold tabular-nums">
            {breakEvenCpl < 0.01 ? "Below KES 0.01" : `Up to KES ${inputFormat.format(breakEvenCpl)}`}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            To cover your ad costs. Your estimate uses KES {inputFormat.format(inputs.costPerLead)} per enquiry.
          </p>
        </div>

        {belowFloor && (
          <div className="mt-4 flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
            <p>
              About {formatKes(result.metaDailySpend ?? 0)} a day goes to Meta, below the {formatKes(META_DAILY_FLOOR)} starting point per ad set.{" "}
              <Link
                to="/agency/blog/how-much-should-a-kenyan-sme-spend-on-meta-ads"
                className="font-semibold text-primary underline underline-offset-2"
              >
                Read the Meta budget guide
              </Link>
            </p>
          </div>
        )}

        <details className="group mt-4 rounded-xl border border-border">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-2 text-sm font-semibold hover:bg-muted/30 [&::-webkit-details-marker]:hidden">
            Full breakdown
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="border-t border-border px-4 pb-4">
            <dl className="divide-y divide-border">
              <ResultLine label="Monthly ad costs including selected fees" value={formatKes(result.totalCost)} />
              <ResultLine label="Monthly sales revenue" value={formatKes(result.revenue)} />
              <ResultLine label={`Profit from sales at ${inputFormat.format(inputs.marginPct)}% margin`} value={formatKes(result.grossProfit)} />
              <ResultLine label="Ad spend per sale" value={formatKes(result.costPerSale)} />
              <ResultLine label="Revenue per shilling of ad spend" value={`${formatEstimate(result.roas)}×`} />
            </dl>
            <h3 className="mt-3 border-t border-border pt-3 text-sm font-semibold">Other ways to break even</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-muted-foreground">
              <li>
                {result.breakEvenLeadsPerSale >= 1
                  ? `Make at least 1 sale per ${inputFormat.format(Math.floor(result.breakEvenLeadsPerSale))} enquiries.`
                  : "Even a sale from every enquiry would fall short at this sale value and cost."}
              </li>
              <li>Average sale of at least {formatKes(Math.ceil(result.breakEvenSaleValue))}.</li>
            </ul>
          </div>
        </details>

        <p className="mt-4 text-sm text-muted-foreground">Actual results depend on your market, offer and ads.</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-2 text-sm">
          <Button
            type="button"
            variant="ghost"
            onClick={() => copyLink(inputsToSearch(inputs))}
            disabled={Boolean(invalidField)}
            className="h-11 px-2 text-primary"
          >
            {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
            {copied ? "Link copied" : "Copy estimate link"}
          </Button>
          <a
            href={invalidField ? undefined : whatsappUrl}
            aria-disabled={invalidField ? true : undefined}
            target="_blank"
            rel="noopener noreferrer"
            data-track-location="ad_budget_calculator"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm font-medium text-muted-foreground hover:text-foreground aria-disabled:opacity-50"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" /> Share on WhatsApp
          </a>
          <a
            href={CALENDLY_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-track-location="ad_budget_calculator"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" /> Book a free call
          </a>
        </div>
        <span role="status" className="sr-only">{copied ? "Estimate link copied." : ""}</span>
      </section>
    </div>
  );
};

const AgencyCalculator = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get("mode");
  const showForecast = mode === "forecast" || (mode !== "targets" && FORECAST_QUERY.some((key) => searchParams.has(key)));
  const reading = CALCULATOR_READING.map((slug) => blogPosts.find((p) => p.slug === slug)).filter(
    (p): p is BlogPost => Boolean(p),
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <Seo {...calculatorHead()} />
      <SiteHeader />
      <main className="agency-page min-h-screen bg-background text-foreground">
        <div className="mx-auto max-w-6xl px-4 pb-24 pt-20 sm:px-8 sm:pt-24">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link to="/" className="inline-flex items-center gap-2 transition-colors hover:text-primary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Agency
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" aria-hidden="true" />
            <span>Ad Budget Calculator</span>
          </nav>

          <header className="mt-5 max-w-3xl sm:mt-8">
            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              {CALCULATOR_TITLE}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">{CALCULATOR_INTRO}</p>
          </header>

          <Tabs
            value={showForecast ? "forecast" : "targets"}
            onValueChange={(value) => {
              const next = new URLSearchParams(searchParams);
              next.set("mode", value);
              setSearchParams(next, { replace: true });
            }}
            className="mt-6 sm:mt-8"
          >
            <TabsList aria-label="Calculator mode" className="grid h-auto w-full max-w-md grid-cols-2 gap-1 rounded-xl border border-border bg-card">
              <TabsTrigger value="targets" className="min-h-11 rounded-lg px-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Plan a budget
              </TabsTrigger>
              <TabsTrigger value="forecast" className="min-h-11 rounded-lg px-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                Detailed forecast
              </TabsTrigger>
            </TabsList>
            <TabsContent value="targets" forceMount className="mt-4 data-[state=inactive]:hidden">
              <BudgetTargets />
            </TabsContent>
            <TabsContent value="forecast" forceMount className="mt-4 data-[state=inactive]:hidden">
              <ForecastCalculator />
            </TabsContent>
          </Tabs>

          {/* How it works */}
          <section className="mx-auto mt-24 max-w-3xl">
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">How the calculator works</h2>
            {CALCULATOR_METHOD.map((p) => (
              <p key={p} className="mt-4 text-base leading-relaxed text-muted-foreground">
                {p}
              </p>
            ))}
          </section>

          <section className="mx-auto mt-16 max-w-3xl">
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Questions</h2>
            <div className="mt-6 divide-y divide-border border-y border-border">
              {CALCULATOR_FAQS.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                    {f.q}
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-3 text-base leading-relaxed text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          {reading.length > 0 && (
            <section className="mx-auto mt-16 max-w-3xl">
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Go deeper on the numbers</h2>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {reading.map((p) => (
                  <li key={p.slug}>
                    <Link
                      to={`/agency/blog/${p.slug}`}
                      className="group flex h-full flex-col rounded-xl border border-border p-5 transition-colors hover:border-primary/40"
                    >
                      <span className="text-xs font-semibold uppercase tracking-wider text-primary">{p.category}</span>
                      <span className="mt-2 font-semibold group-hover:text-primary">{p.title}</span>
                      <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm text-muted-foreground">
                        Read <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default AgencyCalculator;
