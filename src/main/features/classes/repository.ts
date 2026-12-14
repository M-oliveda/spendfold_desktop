import { and, asc, desc, eq, sql } from "drizzle-orm";

import { classes, expenses, families } from "../../db/schema.ts";
import { containsText, qualified } from "../catalog/search.ts";

import type {
  ClassOption,
  ClassRow,
  ClassSort,
} from "../../../shared/schemas/class.ts";
import type { SortDirection } from "../../../shared/schemas/paging.ts";
import type { DbExecutor } from "../../db/client.ts";
import type { IWindow } from "../families/repository.ts";
import type { SQL } from "drizzle-orm";

// Classes (MASTERPLAN 4.3): explicit columns, filtered, sorted and paged in
// SQL; each row carries its family's name, read through the foreign key.

/** Expenses in the class. */
const EXPENSE_COUNT = sql<number>`(
  SELECT count(*) FROM ${expenses}
  WHERE ${qualified(expenses, expenses.classId)} = ${qualified(classes, classes.id)}
)`.mapWith(Number);

/** The columns every read selects. */
const ROW = {
  id: classes.id,
  name: classes.name,
  description: classes.description,
  familyId: classes.familyId,
  familyName: families.name,
  expenseCount: EXPENSE_COUNT,
  createdAt: classes.createdAt,
  updatedAt: classes.updatedAt,
};

const NAME_ORDER = sql`${classes.name} COLLATE NOCASE`;

const SORT_COLUMNS: Readonly<Record<ClassSort, SQL>> = {
  name: NAME_ORDER,
  family: sql`${families.name} COLLATE NOCASE`,
  expenseCount: sql`${EXPENSE_COUNT}`,
};

/** What a Classes list filters and sorts by. */
export interface IClassFilter {
  readonly search?: string | undefined;
  readonly familyId?: number | undefined;
  readonly sort: ClassSort;
  readonly direction: SortDirection;
}

function where(filter: IClassFilter): SQL | undefined {
  return and(
    filter.familyId === undefined
      ? undefined
      : eq(classes.familyId, filter.familyId),
    filter.search === undefined
      ? undefined
      : containsText([classes.name, classes.description], filter.search)
  );
}

/**
 * The classes matching `filter`, in its order (ties by name, then id), and
 * how many match in all.
 */
export function listClasses(
  db: DbExecutor,
  filter: IClassFilter,
  window?: IWindow
): { rows: ClassRow[]; total: number } {
  const order = filter.direction === "asc" ? asc : desc;
  const condition = where(filter);
  const query = db
    .select(ROW)
    .from(classes)
    .innerJoin(families, eq(classes.familyId, families.id))
    .where(condition)
    .orderBy(
      order(SORT_COLUMNS[filter.sort]),
      asc(NAME_ORDER),
      asc(classes.id)
    );
  const rows =
    window === undefined
      ? query.all()
      : query.limit(window.limit).offset(window.offset).all();
  // count(*) without GROUP BY always returns exactly one row.
  const total = db
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(classes)
    .where(condition)
    .all()
    .reduce((sum, row) => sum + row.total, 0);
  return { rows, total };
}

/** One class with its family and count. */
export function findClassById(
  db: DbExecutor,
  id: number
): ClassRow | undefined {
  return db
    .select(ROW)
    .from(classes)
    .innerJoin(families, eq(classes.familyId, families.id))
    .where(eq(classes.id, id))
    .get();
}

/**
 * Every class with its family, by family name, then class name (ASCII
 * case-insensitive, like the lists), for pickers and filters.
 */
export function listClassOptions(db: DbExecutor): ClassOption[] {
  return db
    .select({
      id: classes.id,
      name: classes.name,
      familyId: classes.familyId,
      familyName: families.name,
    })
    .from(classes)
    .innerJoin(families, eq(classes.familyId, families.id))
    .orderBy(
      asc(sql`${families.name} COLLATE NOCASE`),
      asc(NAME_ORDER),
      asc(classes.id)
    )
    .all();
}

/** Every class's id and name, for the uniqueness check (D11). */
export function listClassNames(
  db: DbExecutor
): { readonly id: number; readonly name: string }[] {
  return db.select({ id: classes.id, name: classes.name }).from(classes).all();
}

/** Whether a family exists. */
export function familyExists(db: DbExecutor, id: number): boolean {
  return (
    db
      .select({ id: families.id })
      .from(families)
      .where(eq(families.id, id))
      .get() !== undefined
  );
}

/** A class's family, name and description. */
export interface IClassValues {
  readonly familyId: number;
  readonly name: string;
  readonly description: string | null;
}

/** Inserts a class and returns its id; `now` is ISO 8601 UTC. */
export function insertClass(
  db: DbExecutor,
  values: IClassValues,
  now: string
): number {
  return db
    .insert(classes)
    .values({ ...values, createdAt: now, updatedAt: now })
    .returning({ id: classes.id })
    .get().id;
}

/** Replaces a class's family, name and description. */
export function updateClass(
  db: DbExecutor,
  id: number,
  values: IClassValues,
  now: string
): void {
  db.update(classes)
    .set({ ...values, updatedAt: now })
    .where(eq(classes.id, id))
    .run();
}

/** Deletes a class; the database refuses one that still has expenses. */
export function deleteClass(db: DbExecutor, id: number): void {
  db.delete(classes).where(eq(classes.id, id)).run();
}
