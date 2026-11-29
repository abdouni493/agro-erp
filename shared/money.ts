/**
 * Money is stored everywhere as an integer number of **minor units** (centimes
 * for DZD). This guarantees exact arithmetic with no floating point drift.
 * All conversions to/from human-facing decimal values happen at the edges.
 */

export const MINOR_PER_MAJOR = 100;

/** Convert a decimal major amount (e.g. 1234.56) to minor units (123456). */
export function toMinor(major: number): number {
  return Math.round(major * MINOR_PER_MAJOR);
}

/** Convert minor units (123456) to a decimal major amount (1234.56). */
export function fromMinor(minor: number): number {
  return minor / MINOR_PER_MAJOR;
}

/**
 * Format minor units as a localized currency string.
 * Uses fr-DZ / ar-DZ grouping. Always shows the sign explicitly for ledger use
 * when `signed` is true so meaning never relies on colour alone.
 */
export function formatMoney(
  minor: number,
  locale: 'fr' | 'ar' = 'fr',
  opts: { currency?: string; signed?: boolean; decimals?: number } = {},
): string {
  const { currency = 'DZD', signed = false, decimals = 2 } = opts;
  const intlLocale = locale === 'ar' ? 'ar-DZ' : 'fr-DZ';
  const value = fromMinor(Math.abs(minor));
  const formatted = new Intl.NumberFormat(intlLocale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
  const symbol = currency === 'DZD' ? (locale === 'ar' ? 'دج' : 'DA') : currency;
  const sign = minor < 0 ? '−' : signed ? '+' : '';
  return `${sign}${formatted} ${symbol}`.trim();
}

/** Sum a list of minor-unit amounts exactly. */
export function sumMinor(values: number[]): number {
  return values.reduce((acc, v) => acc + v, 0);
}

/**
 * Apply a percentage (e.g. commission) to a minor amount with explicit
 * half-up rounding to the nearest minor unit. Rate is a fraction (0.10 = 10%).
 */
export function applyRate(minor: number, rate: number): number {
  return Math.round(minor * rate);
}
