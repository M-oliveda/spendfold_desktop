import type { MinorAmount } from "./money.ts";

// Shares and changes between money totals (MASTERPLAN 4.7: sums run on
// integers). Totals can pass 2^53, so the division runs on BigInt and the
// result is a whole number of basis points (1 bp = 0.01 %), which `Intl`
// formats as a percentage.

/** Basis points in one whole (100 %). */
export const BASIS_POINTS = 10_000;

/** The largest change reported, in basis points (1,000,000,000 %). */
export const MAX_CHANGE_BASIS_POINTS = 100_000_000_000;

/**
 * The largest change shown as a number on screen, in basis points (999 %);
 * a larger one reads "more than 999 %", with the exact figure beside it.
 */
export const MAX_SHOWN_CHANGE_BASIS_POINTS = 99_900;

/**
 * `dividend / divisor` rounded half to even, for any sign of the dividend.
 *
 * @throws RangeError when `divisor` is not positive.
 */
export function divideHalfEven(dividend: bigint, divisor: bigint): bigint {
  if (divisor <= 0n) {
    throw new RangeError("divisor must be positive");
  }
  const negative = dividend < 0n;
  const magnitude = negative ? -dividend : dividend;
  let quotient = magnitude / divisor;
  const twice = (magnitude % divisor) * 2n;
  if (twice > divisor || (twice === divisor && quotient % 2n !== 0n)) {
    quotient += 1n;
  }
  return negative ? -quotient : quotient;
}

/**
 * The share of `part` in `total`, in basis points (2500 is 25 %); 0 when
 * the total is 0.
 */
export function shareBasisPoints(
  part: MinorAmount,
  total: MinorAmount
): number {
  const whole = BigInt(total);
  if (whole === 0n) {
    return 0;
  }
  return Number(divideHalfEven(BigInt(part) * BigInt(BASIS_POINTS), whole));
}

/**
 * How much `current` changed against `previous`, in basis points (-1500 is
 * 15 % less), at most {@link MAX_CHANGE_BASIS_POINTS}; `null` when there
 * is nothing to compare with (a previous total of 0).
 */
export function changeBasisPoints(
  current: MinorAmount,
  previous: MinorAmount
): number | null {
  const before = BigInt(previous);
  if (before === 0n) {
    return null;
  }
  const change = divideHalfEven(
    (BigInt(current) - before) * BigInt(BASIS_POINTS),
    before
  );
  // Amounts are never negative, so a change is never below -100 %.
  return change > BigInt(MAX_CHANGE_BASIS_POINTS)
    ? MAX_CHANGE_BASIS_POINTS
    : Number(change);
}

/**
 * Formats basis points as a percentage with `decimals` decimals, one by
 * default (`12.5 %`).
 */
export function formatBasisPoints(
  basisPoints: number,
  locale: string,
  decimals = 1
): string {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(basisPoints / BASIS_POINTS);
}

/** The smallest share shown as a number: 0.1 %, one decimal's step. */
export const MIN_SHOWN_SHARE_BASIS_POINTS = 10;

/**
 * Whether a share would read "0.0 %" although its amount is not 0, so it
 * reads "< 0.1 %" instead. One decimal rounds half up, so below 0.05 %.
 */
export function isShareHidden(basisPoints: number, part: MinorAmount): boolean {
  return BigInt(part) > 0n && basisPoints * 2 < MIN_SHOWN_SHARE_BASIS_POINTS;
}

/**
 * Formats a share with one decimal (`12.5 %`), or, when it would read
 * "0.0 %" for an amount that is not 0, gives the smallest shown share to
 * `hidden`, which words it (`< 0.1 %`, message `app:share.hidden`).
 */
export function formatShare(
  basisPoints: number,
  part: MinorAmount,
  locale: string,
  hidden: (percent: string) => string
): string {
  return isShareHidden(basisPoints, part)
    ? hidden(formatBasisPoints(MIN_SHOWN_SHARE_BASIS_POINTS, locale))
    : formatBasisPoints(basisPoints, locale);
}
