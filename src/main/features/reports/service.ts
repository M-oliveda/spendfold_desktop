import { monthKeys } from "../../../shared/dates.ts";
import { toDecimalString } from "../../../shared/money.ts";
import { BASIS_POINTS, shareBasisPoints } from "../../../shared/ratios.ts";
import { summarizeExpenses } from "../expenses/repository.ts";
import { readCurrency } from "../settings/repository.ts";
import { groupTotals } from "./repository.ts";

import type {
  Report,
  ReportGroup,
  reportQuerySchema,
  ReportRow,
} from "../../../shared/schemas/report.ts";
import type { z } from "../../../shared/zod.ts";
import type {
  ISessionStore,
  StoreExecutor,
} from "../../session/session-store.ts";
import type { IExpenseFilter } from "../expenses/repository.ts";
import type { ICsvFile } from "../export/service.ts";
import type { IGroupTotal, IReportRange } from "./repository.ts";

type ReportQueryOutput = z.output<typeof reportQuerySchema>;

/**
 * Orders groups by exact total, largest first; equal totals by name, then
 * by key, so the order never depends on SQLite's.
 */
export function byTotalDesc(a: IGroupTotal, b: IGroupTotal): number {
  const difference = BigInt(b.totalMinor) - BigInt(a.totalMinor);
  if (difference !== 0n) {
    return difference > 0n ? 1 : -1;
  }
  if (a.label !== b.label) {
    return a.label < b.label ? -1 : 1;
  }
  return a.key < b.key ? -1 : 1;
}

/** Every month from `from` to `to`, with an empty group where nothing was spent. */
export function fillMonths(
  groups: readonly IGroupTotal[],
  from: string,
  to: string
): (IGroupTotal | (Omit<IGroupTotal, "minMinor" | "maxMinor"> & {
  readonly minMinor: null;
  readonly maxMinor: null;
}))[] {
  const byMonth = new Map(groups.map((group) => [group.key, group]));
  return monthKeys(from, to).map(
    (month) =>
      byMonth.get(month) ?? {
        key: month,
        label: month,
        familyName: null,
        count: 0,
        totalMinor: "0",
        minMinor: null,
        maxMinor: null,
      }
  );
}

/** Every expense of a report's range, as an Expenses filter. */
export function rangeFilter(range: IReportRange): IExpenseFilter {
  return {
    from: range.from,
    to: range.to,
    familyId: range.familyId,
    attachments: "any",
    sort: "spentOn",
    direction: "desc",
  };
}

/** The groups of a report, ordered, with their shares of `total`. */
function reportRows(
  db: StoreExecutor,
  query: ReportQueryOutput,
  total: string
): ReportRow[] {
  const groups = groupTotals(db, query, query.groupBy);
  const ordered =
    query.groupBy === "month"
      ? fillMonths(groups, query.from, query.to)
      : groups.toSorted(byTotalDesc);
  return ordered.map((group) => ({
    ...group,
    shareBasisPoints: shareBasisPoints(group.totalMinor, total),
  }));
}

/** The header keys of a report's CSV, by grouping. */
const CSV_GROUP_COLUMNS: Readonly<Record<ReportGroup, readonly string[]>> = {
  family: ["app:csv.columns.family"],
  class: ["app:csv.columns.class", "app:csv.columns.family"],
  month: ["app:csv.columns.month"],
};

/** A share in basis points as a plain percentage: `12.50`. */
function percentString(basisPoints: number): string {
  const hundredths = basisPoints % (BASIS_POINTS / 100);
  return `${String(Math.trunc(basisPoints / 100))}.${String(hundredths).padStart(2, "0")}`;
}

/** What {@link createReportsService} needs. */
export interface IReportsServiceDeps {
  readonly session: ISessionStore;
}

/** Reports (F2): every role reads and exports them (MASTERPLAN 4.5). */
export interface IReportsService {
  /** The groups of a period and their totals. */
  get: (query: ReportQueryOutput) => Report;
  /** The report as CSV: one row per group. */
  csvFile: (query: ReportQueryOutput) => ICsvFile;
}

/** Creates the reports service. Electron-free. */
export function createReportsService(
  deps: IReportsServiceDeps
): IReportsService {
  const db = (): StoreExecutor => deps.session.db();

  function get(query: ReportQueryOutput): Report {
    const summary = summarizeExpenses(db(), rangeFilter(query));
    return {
      groupBy: query.groupBy,
      rows: reportRows(db(), query, summary.totalMinor),
      summary,
    };
  }

  return {
    get,

    csvFile: (query) => {
      const currency = readCurrency(db());
      const report = get(query);
      return {
        defaultName: `Spendfold-report-${query.groupBy}-${query.from}-${query.to}.csv`,
        header: [
          ...CSV_GROUP_COLUMNS[query.groupBy],
          "app:csv.columns.count",
          "app:csv.columns.amount",
          "app:csv.columns.currency",
          "app:csv.columns.share",
        ],
        // ISO months and plain decimals read the same in every spreadsheet.
        rows: report.rows.map((row) => [
          row.label,
          ...(query.groupBy === "class" ? [row.familyName] : []),
          row.count,
          toDecimalString(row.totalMinor, currency),
          currency,
          percentString(row.shareBasisPoints),
        ]),
      };
    },
  };
}
