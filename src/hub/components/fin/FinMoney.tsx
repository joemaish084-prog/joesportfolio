import { cn } from "@/lib/utils";
import { formatMoney } from "../../lib/money";
import { usePrivacy } from "../../lib/privacy";

/** An amount in its own account's currency ("USD 250"). Masks itself when amounts are hidden, like <Money>. */
export function NativeMoney({ value, currency, cents, className }: { value: number; currency: string; cents?: boolean; className?: string }) {
  const { hidden } = usePrivacy();
  return <span className={cn("hub-tabular whitespace-nowrap", className)}>{hidden ? `${currency} ••••••` : formatMoney(value, currency, { cents })}</span>;
}
