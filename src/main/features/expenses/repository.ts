import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";

import { attachments, classes, expenses, families } from "../../db/schema.ts";
import { containsText, qualified } from "../catalog/search.ts";

import type {
  AttachmentFilter,
  ExpenseRow,
  ExpenseSort,
  ExpenseSummary,
} from "../../../shared/schemas/expense.ts";
import type { SortDirection } from "../../../shared/schemas/paging.ts";
import type { DbExecutor } from "../../db/client.ts";
import type { IWindow } from "../families/repository.ts";
import type { SQL } from "drizzle-orm";

// Expenses (MASTERPLAN 4.3): explicit columns, filtered, sorted and paged in
// SQL; each row carries its class and family, read through the foreign keys
// (the family of an expense always comes from its class).

/** Attachments of the expense. */
const ATTACHMENT_COUNT = sql<number>`(
  SELECT count(*) FROM ${attachments}
  WHERE ${qualified(attachments, attachments.expenseId)} = ${qualified(expenses, expenses.id)}
)`.mapWith(Number);

/** Whether the expense has an attachment. */
const HAS_ATTACHMENT = sql`EXISTS (
  SELECT 1 FROM ${attachments}
  WHERE ${qualified(attachments, attachments.expenseId)} = ${qualified(expenses, expenses.id)}
)`;

/** The columns every read selects. */
const ROW = {
  id: expenses.id,
  spentOn: expenses.spentOn,
  amountMinor: expenses.amountMinor,
  classId: expenses.classId,
  className: classes.name,
  familyId: classes.familyId,
  familyName: families.name,
  receiptNumber: expenses.receiptNumber,
  notes: expenses.notes,
  attachmentCount: ATTACHMENT_COUNT,
  createdAt: expenses.createdAt,
  updatedAt: expenses.updatedAt,
};

const SORT_COLUMNS: Readonly<Record<ExpenseSort, SQL>> = {
  spentOn: sql`${expenses.spentOn}`,
  amount: sql`${expenses.amountMinor}`,
  family: sql`${families.name} COLLATE NOCASE`,
  class: sql`${classes.name} COLLATE NOCASE`,
  receiptNumber: sql`${expenses.receiptNumber} COLLATE NOCASE`,
};

/** What an Expenses list filters and sorts by. */
export interface IExpenseFilter {
  /** ISO `YYYY-MM-DD`, included. */
  readonly from: string;
  /** ISO `YYYY-MM-DD`, included. */
  readonly to: string;
  readonly familyId?: number | undefined;
  readonly classId?: number | undefined;
  readonly amountMin?: number | undefined;
  readonly amountMax?: number | undefined;
  readonly attachments: AttachmentFilter;
  readonly search?: string | undefined;
  readonly sort: ExpenseSort;
  readonly direction: SortDirection;
}

const ATTACHMENT_CONDITIONS: Readonly<
  Record<AttachmentFilter, SQL | undefined>
> = {
  any: undefined,
  with: HAS_ATTACHMENT,
  without: sql`NOT ${HAS_ATTACHMENT}`,
};

function where(filter: IExpenseFilter): SQL | undefined {
  const optional = <T>(
    value: T | undefined,
    condition: (present: T) => SQL | undefined
  ): SQL | undefined => (value === undefined ? undefined : condition(value));
  return and(
    gte(expenses.spentOn, filter.from),
    lte(expenses.spentOn, filter.to),
    optional(filter.familyId, (id) => eq(classes.familyId, id)),
    optional(filter.classId, (id) => eq(expenses.classId, id)),
    optional(filter.amountMin, (min) => gte(expenses.amountMinor, min)),
    optional(filter.amountMax, (max) => lte(expenses.amountMinor, max)),
    ATTACHMENT_CONDITIONS[filter.attachments],
    optional(filter.search, (text) =>
      containsText([expenses.receiptNumber, expenses.notes], text)
    )
  );
}

/**
 * The expenses matching `filter`, in its order (ties by id in the same
 * direction, so the newest come first by default). How many match comes
 * from {@link summarizeExpenses}.
 */
export function listExpenses(
  db: DbExecutor,
  filter: IExpenseFilter,
  window?: IWindow
): ExpenseRow[] {
  const order = filter.direction === "asc" ? asc : desc;
  const query = db
    .select(ROW)
    .from(expenses)
    .innerJoin(classes, eq(expenses.classId, classes.id))
    .innerJoin(families, eq(classes.familyId, families.id))
    .where(where(filter))
    .orderBy(order(SORT_COLUMNS[filter.sort]), order(expenses.id));
  return window === undefined
    ? query.all()
    : query.limit(window.limit).offset(window.offset).all();
}

/** 10^6 and 10^12, the parts the total is added up in. */
const MILLION = 1_000_000n;

/**
 * The count, total, minimum and maximum of every expense matching
 * `filter`. One sum of amounts up to 10^15 can pass SQLite's 64-bit
 * integers (`SUM` then fails) and 2^53 (beyond exact JavaScript numbers),
 * so the amounts are added in three parts of at most six digits each
 * (exact for billions of rows) and combined as a BigInt (ADR 0004).
 */
export function summarizeExpenses(
  db: DbExecutor,
  filter: IExpenseFilter
): ExpenseSummary {
  const amount = expenses.amountMinor;
  // An aggregate without GROUP BY always returns exactly one row.
  return db
    .select({
      count: sql<number>`count(*)`.mapWith(Number),
      high: sql<number>`coalesce(sum(${amount} / 1000000000000), 0)`,
      middle: sql<number>`coalesce(sum((${amount} / 1000000) % 1000000), 0)`,
      low: sql<number>`coalesce(sum(${amount} % 1000000), 0)`,
      minMinor: sql<number | null>`min(${amount})`,
      maxMinor: sql<number | null>`max(${amount})`,
    })
    .from(expenses)
    .innerJoin(classes, eq(expenses.classId, classes.id))
    .where(where(filter))
    .all()
    .reduce<ExpenseSummary>(
      (_empty, { count, high, middle, low, minMinor, maxMinor }) => ({
        count,
        totalMinor: (
          (BigInt(high) * MILLION + BigInt(middle)) * MILLION +
          BigInt(low)
        ).toString(),
        minMinor,
        maxMinor,
      }),
      { count: 0, totalMinor: "0", minMinor: null, maxMinor: null }
    );
}

/** One expense with its class, family and attachment count. */
export function findExpenseById(
  db: DbExecutor,
  id: number
): ExpenseRow | undefined {
  return db
    .select(ROW)
    .from(expenses)
    .innerJoin(classes, eq(expenses.classId, classes.id))
    .innerJoin(families, eq(classes.familyId, families.id))
    .where(eq(expenses.id, id))
    .get();
}

/** Whether a class exists. */
export function classExists(db: DbExecutor, id: number): boolean {
  return (
    db
      .select({ id: classes.id })
      .from(classes)
      .where(eq(classes.id, id))
      .get() !== undefined
  );
}

/** An expense's own values. */
export interface IExpenseValues {
  readonly classId: number;
  /** ISO `YYYY-MM-DD`. */
  readonly spentOn: string;
  readonly amountMinor: number;
  readonly receiptNumber: string | null;
  readonly notes: string | null;
}

/** Inserts an expense and returns its id; `now` is ISO 8601 UTC. */
export function insertExpense(
  db: DbExecutor,
  values: IExpenseValues & { readonly createdBy: number },
  now: string
): number {
  return db
    .insert(expenses)
    .values({ ...values, createdAt: now, updatedAt: now })
    .returning({ id: expenses.id })
    .get().id;
}

/** Replaces an expense's values; `createdBy` never changes. */
export function updateExpense(
  db: DbExecutor,
  id: number,
  values: IExpenseValues,
  now: string
): void {
  db.update(expenses)
    .set({ ...values, updatedAt: now })
    .where(eq(expenses.id, id))
    .run();
}

/** Deletes an expense; its attachments go with it (`ON DELETE CASCADE`). */
export function deleteExpense(db: DbExecutor, id: number): void {
  db.delete(expenses).where(eq(expenses.id, id)).run();
}

/** One row of a bulk insert, with its own author and timestamps. */
export interface IBulkExpense extends IExpenseValues {
  readonly createdBy: number;
  /** ISO 8601 UTC, used for both timestamps. */
  readonly createdAt: string;
}

/**
 * Inserts many expenses through one prepared statement. Run it inside a
 * transaction: the development seed writes about 50,000 rows this way
 * (MASTERPLAN 8.1). No audit events are written for them.
 */
export function insertExpenses(
  db: DbExecutor,
  rows: Iterable<IBulkExpense>
): number {
  const statement = db
    .insert(expenses)
    .values({
      classId: sql.placeholder("classId"),
      spentOn: sql.placeholder("spentOn"),
      amountMinor: sql.placeholder("amountMinor"),
      receiptNumber: sql.placeholder("receiptNumber"),
      notes: sql.placeholder("notes"),
      createdBy: sql.placeholder("createdBy"),
      createdAt: sql.placeholder("createdAt"),
      updatedAt: sql.placeholder("createdAt"),
    })
    .prepare();
  let count = 0;
  for (const row of rows) {
    statement.run({ ...row });
    count += 1;
  }
  return count;
}
