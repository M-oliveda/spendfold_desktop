import { PERIOD_PRESETS, periodRange } from "@shared/dates.ts";

import type { IDateRange } from "@shared/dates.ts";

// The period of a list or report (MASTERPLAN 4.6, D29): a preset resolved
// against the user's today, or a custom range. Expenses and Reports keep it
// in the address.

/** The period choices: the presets, or a range the user picks. */
export const PERIOD_CHOICES = [...PERIOD_PRESETS, "custom"] as const;

/** A period choice. */
export type PeriodChoice = (typeof PERIOD_CHOICES)[number];

/** A period as it sits in the address. */
export interface IPeriodQuery {
  readonly period: PeriodChoice;
  readonly from?: string | undefined;
  readonly to?: string | undefined;
}

/** The dates a choice covers: a preset seen from `today`, or the range. */
export function resolvePeriod(query: IPeriodQuery, today: string): IDateRange {
  // The address schemas guarantee both dates for "custom".
  return query.period === "custom"
    ? { from: query.from ?? today, to: query.to ?? today }
    : periodRange(query.period, today);
}
