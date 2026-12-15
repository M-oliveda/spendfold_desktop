import { appDateSchema, isoDateSchema } from "../dates.ts";
import { z } from "../zod.ts";
import { amountMinorSchema } from "./expense.ts";
import { rowIdSchema } from "./paging.ts";

// The dashboard (F1, MASTERPLAN 4.6 `/`). Totals are strings of digits: a
// sum of amounts can pass 2^53 (ADR 0004). Shares and changes are basis
// points (src/shared/ratios.ts).

/** How many families and classes the dashboard ranks (owner decision). */
export const DASHBOARD_TOP_COUNT = 5;

/** How many months the trend shows, the current one included. */
export const DASHBOARD_TREND_MONTHS = 12;

/** How many recent expenses the dashboard lists (owner decision). */
export const DASHBOARD_RECENT_COUNT = 8;

/** A sum of minor units, as digits. */
export const totalMinorSchema = z.string().regex(/^\d+$/u);

/** `dashboard:get`: the renderer's local date, which "this month" uses. */
export const dashboardQuerySchema = z.strictObject({ today: appDateSchema });

/** A dashboard query. */
export type DashboardQuery = z.input<typeof dashboardQuerySchema>;

/** A total over a range of dates, both ends included. */
const periodTotalSchema = z.strictObject({
  from: isoDateSchema,
  to: isoDateSchema,
  count: z.int().min(0),
  totalMinor: totalMinorSchema,
});

/** A family or class among the month's largest. */
const rankedSchema = z.strictObject({
  id: rowIdSchema,
  name: z.string(),
  /** The class's family; `null` for a family. */
  familyName: z.string().nullable(),
  totalMinor: totalMinorSchema,
  /** Share of the month's total. */
  shareBasisPoints: z.int().min(0).max(10_000),
});

/** One family or class among the month's largest. */
export type DashboardRanked = z.infer<typeof rankedSchema>;

/** One month of the trend. */
const trendMonthSchema = z.strictObject({
  /** `YYYY-MM`. */
  month: z.string().regex(/^\d{4}-\d{2}$/u),
  totalMinor: totalMinorSchema,
});

/** One month of the trend. */
export type TrendMonth = z.infer<typeof trendMonthSchema>;

/** One of the latest expenses. */
const recentExpenseSchema = z.strictObject({
  id: rowIdSchema,
  spentOn: isoDateSchema,
  amountMinor: amountMinorSchema,
  className: z.string(),
  familyName: z.string(),
});

/** One of the latest expenses. */
export type RecentExpense = z.infer<typeof recentExpenseSchema>;

/** `dashboard:get`. */
export const dashboardSchema = z.strictObject({
  /** Whether any expense exists at all, for the empty state. */
  hasExpenses: z.boolean(),
  /** This month, from its first day to today. */
  month: periodTotalSchema,
  /** The previous month up to the same day (its last day at most). */
  previousToDate: periodTotalSchema,
  /** The whole previous month. */
  previousMonth: periodTotalSchema,
  /** `month` against `previousToDate`; `null` when that is 0. */
  changeBasisPoints: z.int().nullable(),
  topFamilies: z.array(rankedSchema).max(DASHBOARD_TOP_COUNT),
  topClasses: z.array(rankedSchema).max(DASHBOARD_TOP_COUNT),
  /** Oldest first; every month, empty ones included. */
  trend: z.array(trendMonthSchema).length(DASHBOARD_TREND_MONTHS),
  /** Newest first, dated today or earlier. */
  recent: z.array(recentExpenseSchema).max(DASHBOARD_RECENT_COUNT),
});

/** The dashboard. */
export type Dashboard = z.infer<typeof dashboardSchema>;
