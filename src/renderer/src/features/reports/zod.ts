import { PERIOD_CHOICES, resolvePeriod } from "@/lib/period.ts";
import { isoDateSchema } from "@shared/dates.ts";
import { rowIdSchema } from "@shared/schemas/paging.ts";
import { REPORT_GROUPS } from "@shared/schemas/report.ts";
import { z } from "@shared/zod.ts";

import type { ReportQuery } from "@shared/schemas/report.ts";

// The Reports screen's address (deviation V8): the shared report query,
// with the period as a preset or a custom range.

/**
 * A report as it sits in the address (`#/reports?groupBy=month&…`): the
 * current year by family unless chosen otherwise. Anything invalid falls
 * back to the defaults.
 */
export const reportUrlSchema = z
  .strictObject({
    period: z.enum(PERIOD_CHOICES).default("thisYear"),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    groupBy: z.enum(REPORT_GROUPS).default("family"),
    familyId: rowIdSchema.optional(),
  })
  .refine(
    (query) =>
      query.period !== "custom" ||
      (query.from !== undefined &&
        query.to !== undefined &&
        query.from <= query.to),
    { error: "rangeReversed" }
  );

/** A report as it sits in the address. */
export type ReportUrlQuery = z.output<typeof reportUrlSchema>;

/** The address keys whose values are numbers. */
export const REPORT_NUMERIC_PARAMS = ["familyId"] as const;

/** The `reports:get` input of the report as shown. */
export function toReportQuery(
  query: ReportUrlQuery,
  today: string
): ReportQuery {
  return {
    ...resolvePeriod(query, today),
    groupBy: query.groupBy,
    familyId: query.familyId,
  };
}
