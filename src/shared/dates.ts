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
