import { addMonths, monthEnd } from "../../../shared/dates.ts";
import { changeBasisPoints, shareBasisPoints } from "../../../shared/ratios.ts";
import {
  DASHBOARD_RECENT_COUNT,
  DASHBOARD_TOP_COUNT,
  DASHBOARD_TREND_MONTHS,
} from "../../../shared/schemas/dashboard.ts";
import { summarizeExpenses } from "../expenses/repository.ts";
import { groupTotals } from "../reports/repository.ts";
import { byTotalDesc, fillMonths, rangeFilter } from "../reports/service.ts";
import { hasExpenses, recentExpenses } from "./repository.ts";

import type {
  Dashboard,
  DashboardRanked,
  dashboardQuerySchema,
} from "../../../shared/schemas/dashboard.ts";
import type { ReportGroup } from "../../../shared/schemas/report.ts";
import type { z } from "../../../shared/zod.ts";
import type {
  ISessionStore,
  StoreExecutor,
} from "../../session/session-store.ts";
import type { IReportRange } from "../reports/repository.ts";

/** The previous month up to the day of `today` (its last day at most). */
export function previousToDateRange(today: string): IReportRange {
  const from = addMonths(today, -1);
  const last = monthEnd(from);
  const sameDay = `${from.slice(0, 8)}${today.slice(8)}`;
  return { from, to: sameDay < last ? sameDay : last };
}

/** What {@link createDashboardService} needs. */
export interface IDashboardServiceDeps {
  readonly session: ISessionStore;
}

/** The dashboard (F1); every role reads it (MASTERPLAN 4.5). */
export interface IDashboardService {
  get: (query: z.output<typeof dashboardQuerySchema>) => Dashboard;
}

/** Creates the dashboard service. Electron-free. */
export function createDashboardService(
  deps: IDashboardServiceDeps
): IDashboardService {
  const db = (): StoreExecutor => deps.session.db();

  function periodTotal(range: IReportRange): Dashboard["month"] {
    const summary = summarizeExpenses(db(), rangeFilter(range));
    return {
      from: range.from,
      to: range.to,
      count: summary.count,
      totalMinor: summary.totalMinor,
    };
  }

  function top(
    range: IReportRange,
    groupBy: ReportGroup,
    total: string
  ): DashboardRanked[] {
    return groupTotals(db(), range, groupBy)
      .toSorted(byTotalDesc)
      .slice(0, DASHBOARD_TOP_COUNT)
      .map((group) => ({
        id: Number(group.key),
        name: group.label,
        familyName: group.familyName,
        totalMinor: group.totalMinor,
        shareBasisPoints: shareBasisPoints(group.totalMinor, total),
      }));
  }

  return {
    get: ({ today }) => {
      // This month so far against the previous month up to the same day
      // (owner decision, Phase 8), plus the whole previous month.
      const monthRange = { from: addMonths(today, 0), to: today };
      const month = periodTotal(monthRange);
      const previousToDate = periodTotal(previousToDateRange(today));
      const previousStart = addMonths(today, -1);
      const trendRange = {
        from: addMonths(today, 1 - DASHBOARD_TREND_MONTHS),
        to: monthEnd(today),
      };
      return {
        hasExpenses: hasExpenses(db()),
        month,
        previousToDate,
        previousMonth: periodTotal({
          from: previousStart,
          to: monthEnd(previousStart),
        }),
        changeBasisPoints: changeBasisPoints(
          month.totalMinor,
          previousToDate.totalMinor
        ),
        topFamilies: top(monthRange, "family", month.totalMinor),
        topClasses: top(monthRange, "class", month.totalMinor),
        trend: fillMonths(
          groupTotals(db(), trendRange, "month"),
          trendRange.from,
          trendRange.to
        ).map((group) => ({ month: group.key, totalMinor: group.totalMinor })),
        recent: recentExpenses(db(), today, DASHBOARD_RECENT_COUNT),
      };
    },
  };
}
