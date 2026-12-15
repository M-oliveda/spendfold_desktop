import { desc, eq, lte } from "drizzle-orm";

import { classes, expenses, families } from "../../db/schema.ts";

import type { RecentExpense } from "../../../shared/schemas/dashboard.ts";
import type { DbExecutor } from "../../db/client.ts";

// The dashboard's own reads (F1); its totals come from the expenses and
// reports repositories.

/** Whether any expense exists. */
export function hasExpenses(db: DbExecutor): boolean {
  return (
    db.select({ id: expenses.id }).from(expenses).limit(1).get() !== undefined
  );
}

/**
 * The latest `limit` expenses dated `today` or earlier, newest first (ties
 * by id, newest first): expenses dated in the future are not "recent".
 */
export function recentExpenses(
  db: DbExecutor,
  today: string,
  limit: number
): RecentExpense[] {
  return db
    .select({
      id: expenses.id,
      spentOn: expenses.spentOn,
      amountMinor: expenses.amountMinor,
      className: classes.name,
      familyName: families.name,
    })
    .from(expenses)
    .innerJoin(classes, eq(expenses.classId, classes.id))
    .innerJoin(families, eq(classes.familyId, families.id))
    .where(lte(expenses.spentOn, today))
    .orderBy(desc(expenses.spentOn), desc(expenses.id))
    .limit(limit)
    .all();
}
