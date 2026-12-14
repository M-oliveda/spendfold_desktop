import { z } from "./zod.ts";

// Dates are stored as ISO `YYYY-MM-DD` (D13). Display through the OS regional
// format arrives with the screens that show dates.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * Tells whether `value` is a real calendar date written as `YYYY-MM-DD`.
 * A round trip through `Date` rejects dates that do not exist, such as
 * `2026-02-30`, whether the parser rejects or rolls them over.
 */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/** Validates an ISO `YYYY-MM-DD` calendar date. */
export const isoDateSchema = z
  .string()
  .refine(isIsoDate, { error: "Expected a date as YYYY-MM-DD" });

/** The local calendar date of `date` as `YYYY-MM-DD`. */
export function toLocalIsoDate(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Formats an ISO 8601 timestamp (such as a last sign-in) in the OS regional
 * format (D13), as a medium date with a short time in the local time zone.
 */
export function formatDateTime(iso: string, regionalLocale: string): string {
  return new Intl.DateTimeFormat(regionalLocale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

/** POSIX names for "no locale", which carry no regional format. */
const POSIX_LOCALES: ReadonlySet<string> = new Set(["C", "POSIX"]);

/**
 * Turns the OS locale into a BCP 47 tag `Intl` accepts (D13). Linux can
 * report POSIX forms such as `en_US.UTF-8`, `de_DE@euro` or `en-US@posix`,
 * which `Intl` rejects with a RangeError; the encoding and modifier are
 * dropped and `_` becomes `-`. Anything still invalid, or `C`/`POSIX`,
 * gives `fallback` (the UI language).
 */
export function toRegionalLocale(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[.@].*$/u, "")
    .replaceAll("_", "-");
  if (POSIX_LOCALES.has(cleaned.toUpperCase())) {
    return fallback;
  }
  try {
    return new Intl.Locale(cleaned).toString();
  } catch {
    return fallback;
  }
}
