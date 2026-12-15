import { isoDateSchema } from "../dates.ts";
import { z } from "../zod.ts";
import { totalMinorSchema } from "./dashboard.ts";
import { amountMinorSchema, expenseSummarySchema } from "./expense.ts";
import { rowIdSchema } from "./paging.ts";

// Reports (F2, MASTERPLAN 4.6 `/reports`): the expenses of a period grouped
// by family, class or month, with a chart and a table (owner decision,
// Phase 8: period, grouping and an optional family). Custom messages are
// keys of `app:validation.*`.

/** How a report groups its expenses. */
export const REPORT_GROUPS = ["family", "class", "month"] as const;

/** A report grouping. */
export type ReportGroup = (typeof REPORT_GROUPS)[number];

/** The longest period a report by month covers (owner decision). */
export const MAX_REPORT_MONTHS = 120;

/** How many calendar months `from` to `to` touch, both included. */
export function monthsSpanned(from: string, to: string): number {
  const months = (iso: string): number =>
    Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7));
  return months(to) - months(from) + 1;
}

/** The fields of a report query. */
export const reportQueryFields = {
  /** First day of the period, included. */
  from: isoDateSchema,
  /** Last day of the period, included. */
  to: isoDateSchema,
  groupBy: z.enum(REPORT_GROUPS).default("family"),
  /** Only this family's expenses. */
  familyId: rowIdSchema.optional(),
};

/** A report's period must be in order, and a report by month not too long. */
export function reportQueryChecks<
  S extends z.ZodType<{
    readonly from: string;
    readonly to: string;
    readonly groupBy: ReportGroup;
  }>,
>(schema: S): S {
  return schema
    .refine((query) => query.from <= query.to, { error: "rangeReversed" })
    .refine(
      (query) =>
        query.groupBy !== "month" ||
        monthsSpanned(query.from, query.to) <= MAX_REPORT_MONTHS,
      { error: "reportTooManyMonths" }
    );
}

/** `reports:get` and `reports:exportCsv`. */
export const reportQuerySchema = reportQueryChecks(
  z.strictObject(reportQueryFields)
);

/** A report query. */
export type ReportQuery = z.input<typeof reportQuerySchema>;

/** One group of a report. */
export const reportRowSchema = z.strictObject({
  /** The family or class id, or the month as `YYYY-MM`. */
  key: z.string(),
  /** The family or class name, or the month as `YYYY-MM`. */
  label: z.string(),
  /** The class's family when grouped by class, else `null`. */
  familyName: z.string().nullable(),
  count: z.int().min(0),
  totalMinor: totalMinorSchema,
  /** `null` for a month without expenses. */
  minMinor: amountMinorSchema.nullable(),
  maxMinor: amountMinorSchema.nullable(),
  /** Share of the report's total. */
  shareBasisPoints: z.int().min(0).max(10_000),
});

/** One group of a report. */
export type ReportRow = z.infer<typeof reportRowSchema>;

/** `reports:get`: the groups (largest first, or months in order) and totals. */
export const reportSchema = z.strictObject({
  groupBy: z.enum(REPORT_GROUPS),
  rows: z.array(reportRowSchema),
  summary: expenseSummarySchema,
});

/** A report. */
export type Report = z.infer<typeof reportSchema>;
