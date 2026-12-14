import { asc, desc, eq, sql } from "drizzle-orm";

import { classes, expenses, families } from "../../db/schema.ts";
import { containsText, qualified } from "../catalog/search.ts";

import type {
  FamilyOption,
  FamilyRow,
  FamilySort,
} from "../../../shared/schemas/family.ts";
import type { SortDirection } from "../../../shared/schemas/paging.ts";
import type { DbExecutor } from "../../db/client.ts";
import type { SQL } from "drizzle-orm";

// Families (MASTERPLAN 4.3): explicit columns, filtered, sorted and paged in
// SQL; the sort column comes from a Zod enum, never from free text.

/** Classes in the family. */
const CLASS_COUNT = sql<number>`(
  SELECT count(*) FROM ${classes}
  WHERE ${qualified(classes, classes.familyId)} = ${qualified(families, families.id)}
)`.mapWith(Number);

/** Expenses in the family's classes. */
const EXPENSE_COUNT = sql<number>`(
  SELECT count(*) FROM ${expenses}
  INNER JOIN ${classes}
    ON ${qualified(expenses, expenses.classId)} = ${qualified(classes, classes.id)}
  WHERE ${qualified(classes, classes.familyId)} = ${qualified(families, families.id)}
)`.mapWith(Number);

/** The columns every read selects. */
const ROW = {
  id: families.id,
  name: families.name,
  description: families.description,
  classCount: CLASS_COUNT,
  expenseCount: EXPENSE_COUNT,
  createdAt: families.createdAt,
  updatedAt: families.updatedAt,
};

const NAME_ORDER = sql`${families.name} COLLATE NOCASE`;

const SORT_COLUMNS: Readonly<Record<FamilySort, SQL>> = {
  name: NAME_ORDER,
  classCount: sql`${CLASS_COUNT}`,
  expenseCount: sql`${EXPENSE_COUNT}`,
};

/** What a Families list filters and sorts by. */
export interface IFamilyFilter {
  readonly search?: string | undefined;
  readonly sort: FamilySort;
  readonly direction: SortDirection;
}

/** A page window; without one, every row. */
export interface IWindow {
  readonly limit: number;
  readonly offset: number;
}

function where(filter: IFamilyFilter): SQL | undefined {
  return filter.search === undefined
    ? undefined
    : containsText([families.name, families.description], filter.search);
}

/**
 * The families matching `filter`, in its order (ties by name, then id), and
 * how many match in all.
 */
export function listFamilies(
  db: DbExecutor,
  filter: IFamilyFilter,
  window?: IWindow
): { rows: FamilyRow[]; total: number } {
  const order = filter.direction === "asc" ? asc : desc;
  const condition = where(filter);
  const query = db
    .select(ROW)
    .from(families)
    .where(condition)
    .orderBy(
      order(SORT_COLUMNS[filter.sort]),
      asc(NAME_ORDER),
      asc(families.id)
    );
  const rows =
    window === undefined
      ? query.all()
      : query.limit(window.limit).offset(window.offset).all();
  // count(*) without GROUP BY always returns exactly one row.
  const total = db
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(families)
    .where(condition)
    .all()
    .reduce((sum, row) => sum + row.total, 0);
  return { rows, total };
}

/** Every family's id and name, by name. */
export function listFamilyOptions(db: DbExecutor): FamilyOption[] {
  return db
    .select({ id: families.id, name: families.name })
    .from(families)
    .orderBy(asc(NAME_ORDER), asc(families.id))
    .all();
}

/** One family with its counts. */
export function findFamilyById(
  db: DbExecutor,
  id: number
): FamilyRow | undefined {
  return db.select(ROW).from(families).where(eq(families.id, id)).get();
}

/** Every family's id and name, for the uniqueness check (D11). */
export function listFamilyNames(
  db: DbExecutor
): { readonly id: number; readonly name: string }[] {
  return db
    .select({ id: families.id, name: families.name })
    .from(families)
    .all();
}

/** A family's name and description. */
export interface IFamilyValues {
  readonly name: string;
  readonly description: string | null;
}

/** Inserts a family and returns its id; `now` is ISO 8601 UTC. */
export function insertFamily(
  db: DbExecutor,
  values: IFamilyValues,
  now: string
): number {
  return db
    .insert(families)
    .values({ ...values, createdAt: now, updatedAt: now })
    .returning({ id: families.id })
    .get().id;
}

/** Replaces a family's name and description. */
export function updateFamily(
  db: DbExecutor,
  id: number,
  values: IFamilyValues,
  now: string
): void {
  db.update(families)
    .set({ ...values, updatedAt: now })
    .where(eq(families.id, id))
    .run();
}

/** Deletes a family; the database refuses one that still has classes. */
export function deleteFamily(db: DbExecutor, id: number): void {
  db.delete(families).where(eq(families.id, id)).run();
}
