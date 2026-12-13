// Money is handled as whole cents ("minor units") anywhere it is added up, so
// 0.1 + 0.2 is exactly 0.3 and balances never drift by a fraction of a cent.

const MAX_MAJOR = 1e12;

/** 12.34 (or "12.34") → 1234. Rounds half away from zero. */
export function toMinor(value: number | string | null | undefined): number {
  const n = typeof value === "string" ? Number(value.replace(/,/g, "")) : Number(value ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.sign(n) * Math.round(Math.abs(n) * 100 + 1e-9);
}

/** 1234 → 12.34 */
export const fromMinor = (minor: number) => Math.round(minor) / 100;

export const sumMinor = (values: number[]) => values.reduce((s, v) => s + v, 0);

/**
 * Typed text → a positive amount with at most two decimals, or null.
 * "45,000" and "1,200.50" are fine; "12.345", "-5", "abc" and 0 are not.
 */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const n = Number(clean);
  return n > 0 && n < MAX_MAJOR ? n : null;
}

/** Like parseMoney but allows zero and a leading minus (opening balances, adjustments). */
export function parseSignedMoney(text: string): number | null {
  const clean = text.replace(/[,\s]/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(clean)) return null;
  const n = Number(clean);
  return Math.abs(n) < MAX_MAJOR ? n : null;
}

const cache = new Map<string, Intl.NumberFormat>();
function formatter(currency: string, decimals: number) {
  const key = `${currency}:${decimals}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat("en-KE", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    cache.set(key, f);
  }
  return f;
}

/** "KES 45,000" or "USD 1,234.50". Whole amounts drop the cents unless asked. */
export function formatMoney(major: number, currency = "KES", opts: { cents?: boolean } = {}) {
  const decimals = opts.cents || Math.round(major * 100) % 100 !== 0 ? 2 : 0;
  const sign = major < 0 ? "−" : "";
  return `${sign}${currency} ${formatter(currency, decimals).format(Math.abs(major))}`;
}

/** 1.2M, 45K — axis ticks and tight tiles. */
export const compactMoney = (n: number) =>
  new Intl.NumberFormat("en-KE", { notation: "compact", maximumFractionDigits: 2 }).format(n);
