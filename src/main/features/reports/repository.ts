import { and, eq, gte, lte, sql } from "drizzle-orm";

import { classes, expenses, families } from "../../db/schema.ts";
import { combineSums, partialSums } from "../expenses/sums.ts";

import type { ReportGroup } from "../../../shared/schemas/report.ts";
import type { DbExecutor } from "../../db/client.ts";
import type { SQL } from "drizzle-orm";

// Totals of expenses grouped by family, class or month (MASTERPLAN 4.6
// `/reports`, F1 and F2), summed exactly in SQL (`sums.ts`). The dashboard
// ranks the same groups.

/** Which expenses a grouped total covers. */
export interface IReportRange {
  /** ISO `YYYY-MM-DD`, included. */
  readonly from: string;
  /** ISO `YYYY-MM-DD`, included. */
  readonly to: string;
  /** Only this family's expenses. */
  readonly familyId?: number | undefined;
}

/** The total of one group. */
export interface IGroupTotal {
  /** The family or class id, or the month as `YYYY-MM`. */
  readonly key: string;
  /** The family or class name, or the month as `YYYY-MM`. */
  readonly label: string;
  /** The class's family, when grouped by class. */
  readonly familyName: string | null;
  readonly count: number;
  /** Digits. */
  readonly totalMinor: string;
  readonly minMinor: number;
  readonly maxMinor: number;
}

const MONTH = sql`substr(${expenses.spentOn}, 1, 7)`;

/** What each grouping selects and groups by. */
const GROUPS: Readonly<
  Record<
    ReportGroup,
    { readonly key: SQL; readonly label: SQL; readonly familyName: SQL }
  >
> = {
  family: {
    key: sql`${families.id}`,
    label: sql`${families.name}`,
    familyName: sql`NULL`,
  },
  class: {
    key: sql`${classes.id}`,
    label: sql`${classes.name}`,
    familyName: sql`${families.name}`,
  },
  month: { key: MONTH, label: MONTH, familyName: sql`NULL` },
};

/**
 * The count, exact total, smallest and largest amount of each group with
 * expenses in `range`, in no particular order (the service sorts them on
 * the exact totals).
 */
export function groupTotals(
  db: DbExecutor,
  range: IReportRange,
  groupBy: ReportGroup
): IGroupTotal[] {
  const group = GROUPS[groupBy];
  const amount = expenses.amountMinor;
  return db
    .select({
      key: sql<string>`${group.key}`.mapWith(String),
      label: sql<string>`${group.label}`.mapWith(String),
      familyName: sql<string | null>`${group.familyName}`,
      count: sql<number>`count(*)`.mapWith(Number),
      ...partialSums(amount),
      minMinor: sql<number>`min(${amount})`.mapWith(Number),
      maxMinor: sql<number>`max(${amount})`.mapWith(Number),
    })
    .from(expenses)
    .innerJoin(classes, eq(expenses.classId, classes.id))
    .innerJoin(families, eq(classes.familyId, families.id))
    .where(
      and(
        gte(expenses.spentOn, range.from),
        lte(expenses.spentOn, range.to),
        range.familyId === undefined
          ? undefined
          : eq(classes.familyId, range.familyId)
      )
    )
    .groupBy(group.key)
    .all()
    .map(({ high, middle, low, ...row }) => ({
      ...row,
      totalMinor: combineSums({ high, middle, low }),
    }));
}
