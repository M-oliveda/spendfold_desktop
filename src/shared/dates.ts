import { z } from "./zod.ts";

// Dates are stored as ISO `YYYY-MM-DD` (D13) and shown in the OS regional
// format. A calendar date has no time zone: it is read and formatted as
// UTC midnight, so the day never shifts with the local offset.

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

/** Earliest expense date the app accepts (owner decision, Phase 7). */
export const MIN_DATE = "1900-01-01";

/** Latest expense date the app accepts (owner decision, Phase 7). */
export const MAX_DATE = "2999-12-31";

/** Validates an ISO date from {@link MIN_DATE} to {@link MAX_DATE}. */
export const appDateSchema = isoDateSchema.refine(
  (value) => value >= MIN_DATE && value <= MAX_DATE,
  { error: "dateOutOfRange" }
);

/** The local calendar date of `date` as `YYYY-MM-DD`. */
export function toLocalIsoDate(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The local midnight of an ISO `YYYY-MM-DD` date, for date pickers, which
 * work in local time (the inverse of {@link toLocalIsoDate}).
 */
export function fromIsoDate(iso: string): Date {
  return new Date(
    Number(iso.slice(0, 4)),
    Number(iso.slice(5, 7)) - 1,
    Number(iso.slice(8, 10))
  );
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

/**
 * Formats an ISO `YYYY-MM-DD` date in the OS regional format (D13), as a
 * medium date (`Dec 14, 2026`, `14 dic 2026`) or a short one (`12/14/26`).
 */
export function formatIsoDate(
  iso: string,
  regionalLocale: string,
  style: "medium" | "short" = "medium"
): string {
  return new Intl.DateTimeFormat(regionalLocale, {
    dateStyle: style,
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00.000Z`));
}

/** A day of the week as React DayPicker counts it: 0 Sunday to 6 Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * The first day of the week in the OS regional format, as React DayPicker
 * counts it: 0 for Sunday to 6 for Saturday (MASTERPLAN 4.7).
 */
export function weekStart(regionalLocale: string): Weekday {
  // `getWeekInfo` (Intl Locale Info) is in V8 and Chromium, but not yet in
  // TypeScript's ES2024 library.
  const locale = new Intl.Locale(regionalLocale) as Intl.Locale & {
    getWeekInfo: () => { readonly firstDay: number };
  };
  // `firstDay` is 1 (Monday) to 7 (Sunday), so the remainder is a Weekday.
  return (locale.getWeekInfo().firstDay % 7) as Weekday;
}

/** The periods the Expenses list offers (MASTERPLAN 4.6, D29). */
export const PERIOD_PRESETS = [
  "thisMonth",
  "lastMonth",
  "thisYear",
  "last12Months",
] as const;

/** A preset period. */
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

/** A range of calendar dates, both ends included. */
export interface IDateRange {
  /** ISO `YYYY-MM-DD`. */
  readonly from: string;
  /** ISO `YYYY-MM-DD`. */
  readonly to: string;
}

function isoOf(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

/** The first and last day of the month `offset` months from `year-month`. */
function monthRange(year: number, month: number, offset: number): IDateRange {
  return {
    from: isoOf(year, month + offset, 1),
    // Day 0 of the next month is the last day of this one.
    to: isoOf(year, month + offset + 1, 0),
  };
}

/**
 * The dates a preset covers, seen from `today` (ISO `YYYY-MM-DD`, the
 * user's local date): whole calendar months and years, so a preset always
 * includes dates later this month or year. "Last 12 months" is the current
 * month and the 11 before it.
 */
export function periodRange(preset: PeriodPreset, today: string): IDateRange {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  switch (preset) {
    case "thisMonth":
      return monthRange(year, month, 0);
    case "lastMonth":
      return monthRange(year, month, -1);
    case "thisYear":
      return { from: isoOf(year, 1, 1), to: isoOf(year, 12, 31) };
    case "last12Months":
      return {
        from: monthRange(year, month, -11).from,
        to: monthRange(year, month, 0).to,
      };
  }
}

/** The first day of the month `offset` months from the month of `iso`. */
export function addMonths(iso: string, offset: number): string {
  return isoOf(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) + offset, 1);
}

/** The last day of the month of an ISO date. */
export function monthEnd(iso: string): string {
  return isoOf(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) + 1, 0);
}

/**
 * Every month from the month of `from` to the month of `to`, both
 * included, as `YYYY-MM`.
 */
export function monthKeys(from: string, to: string): string[] {
  const keys: string[] = [];
  for (
    let month = addMonths(from, 0);
    month.slice(0, 7) <= to.slice(0, 7);
    month = addMonths(month, 1)
  ) {
    keys.push(month.slice(0, 7));
  }
  return keys;
}

/**
 * Formats a `YYYY-MM` month in the OS regional format (D13), such as
 * `Dec 2026` (`short`) or `December 2026` (`long`).
 */
export function formatMonth(
  month: string,
  regionalLocale: string,
  style: "short" | "long" = "short"
): string {
  return new Intl.DateTimeFormat(regionalLocale, {
    year: "numeric",
    month: style,
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00.000Z`));
}
