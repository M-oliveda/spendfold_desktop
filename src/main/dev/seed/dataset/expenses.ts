import { fractionDigits, MAX_AMOUNT_MINOR } from "../../../../shared/money.ts";
import { NOTES_MAX_LENGTH } from "../../../../shared/schemas/expense.ts";
import { listClassOptions } from "../../../features/classes/repository.ts";
import { insertExpenses } from "../../../features/expenses/repository.ts";
import { listUsers } from "../../../features/users/repository.ts";
import { createRandom } from "../random.ts";
import { LONG_CLASS_NAME, textOfLength, UNUSED_CLASS } from "./catalog.ts";

import type { IBulkExpense } from "../../../features/expenses/repository.ts";
import type { IRandom } from "../random.ts";
import type { ISeedContext } from "../run-seed.ts";

/** Random expenses per month at full scale: about 50,000 over 24 months. */
export const EXPENSES_PER_MONTH = 2080;

/** Months of data, the anchor's included (MASTERPLAN 8.1). */
export const MONTHS = 24;

/** Fixed monthly costs: class, day of the month and amount in major units. */
const FIXED: readonly (readonly [string, number, number])[] = [
  ["Rent", 1, 1150],
  ["Gym", 3, 35],
  ["Internet", 5, 45],
  ["Home insurance", 10, 30],
];

/** Typical amounts in major units, and how often each class appears. */
const RANDOM: readonly (readonly [string, number, number, number])[] = [
  ["Electricity", 40, 160, 2],
  ["Water", 15, 60, 2],
  ["Gas", 20, 90, 2],
  ["Repairs", 50, 600, 1],
  ["Groceries", 10, 180, 30],
  ["Restaurants", 15, 120, 12],
  ["Café", 2, 8, 20],
  ["Delivery", 12, 60, 8],
  ["Snacks", 1, 10, 10],
  ["Fuel", 30, 90, 6],
  ["Public transport", 2, 40, 10],
  ["Parking", 2, 25, 5],
  ["Car maintenance", 80, 900, 1],
  ["Taxi", 8, 45, 3],
  ["Pharmacy", 5, 80, 4],
  ["Doctor visits", 40, 200, 1],
  ["Dental care", 60, 400, 1],
  ["Tuition", 200, 900, 1],
  ["Books & supplies", 10, 120, 2],
  ["Online courses", 15, 200, 1],
  ["Cinema", 8, 25, 3],
  ["Concerts", 30, 180, 1],
  ["Travel", 150, 2500, 1],
  ["Hobbies", 10, 150, 3],
  [LONG_CLASS_NAME, 5, 50, 1],
];

const SHORT_NOTES = [
  "Paid by card.",
  "Shared with Ana.",
  "Monthly bill.",
  "Gift for the team.",
  "Cobro duplicado, revisar.",
];

/** A date `days` after the first day of the month `offset` months away. */
function monthDay(anchor: string, offset: number, day: number): string {
  const year = Number(anchor.slice(0, 4));
  const month = Number(anchor.slice(5, 7)) - 1 + offset;
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

/** The last day of the month `offset` months from the anchor's. */
function lastDay(anchor: string, offset: number): number {
  return Number(monthDay(anchor, offset + 1, 0).slice(8, 10));
}

/** What the generator needs to turn names into rows. */
export interface IGeneration {
  readonly anchor: string;
  readonly unit: number;
  readonly classIds: ReadonlyMap<string, number>;
  /** `admin` and `editor`, who share the rows. */
  readonly authors: readonly [number, number];
  readonly random: IRandom;
}

/** The id of `name` in `ids`; the seed's own data always has it. */
export function requireId(
  ids: ReadonlyMap<string, number>,
  name: string
): number {
  const id = ids.get(name);
  if (id === undefined) {
    throw new Error(`The seed data has no ${name}`);
  }
  return id;
}

/** A random amount between `min` and `max` major units, in minor units. */
function amount(generation: IGeneration, min: number, max: number): number {
  const { random, unit } = generation;
  return random.int(min, max - 1) * unit + random.int(0, unit - 1) + 1;
}

/**
 * Every expense of the bulk step, oldest month first (MASTERPLAN 8.1
 * "Expenses"): the monthly fixed costs, weighted random ones, and the edge
 * cases. No date is after the anchor.
 */
export function* generateExpenses(
  generation: IGeneration,
  perMonth: number
): Generator<IBulkExpense> {
  const { anchor, random, authors } = generation;
  let row = 0;
  const make = (
    name: string,
    spentOn: string,
    amountMinor: number,
    notes: string | null = null
  ): IBulkExpense => {
    row += 1;
    return {
      classId: requireId(generation.classIds, name),
      spentOn,
      amountMinor,
      // About 60% carry a receipt number.
      receiptNumber:
        random.next() < 0.6
          ? `R-${spentOn.replaceAll("-", "")}-${String(row)}`
          : null,
      notes,
      createdBy: row % 2 === 0 ? authors[0] : authors[1],
      createdAt: `${spentOn}T12:00:00.000Z`,
    };
  };

  for (let offset = 1 - MONTHS; offset <= 0; offset += 1) {
    const days =
      offset === 0 ? Number(anchor.slice(8, 10)) : lastDay(anchor, offset);
    for (const [name, day, major] of FIXED) {
      if (day <= days) {
        yield make(
          name,
          monthDay(anchor, offset, day),
          major * generation.unit
        );
      }
    }
    for (let index = 0; index < perMonth; index += 1) {
      const [name, min, max] = random.weighted(
        RANDOM.map((entry) => [entry, entry[3]] as const)
      );
      const note = random.weighted<string | null>([
        [null, 70],
        [random.pick(SHORT_NOTES), 30],
      ]);
      yield make(
        name,
        monthDay(anchor, offset, random.int(1, days)),
        amount(generation, min, max),
        note
      );
    }
    // The last day of every full month.
    if (offset < 0) {
      yield make(
        "Groceries",
        monthDay(anchor, offset, days),
        amount(generation, 10, 60)
      );
    }
  }

  // Edge cases (MASTERPLAN 8.1): the smallest and largest amounts, the
  // anchor date, and notes at the 1,000-character limit.
  yield make("Snacks", anchor, 1, "The smallest amount: one minor unit.");
  yield make(
    "Travel",
    monthDay(anchor, 0, 1),
    MAX_AMOUNT_MINOR,
    "The largest amount."
  );
  yield make(
    "Hobbies",
    anchor,
    amount(generation, 10, 50),
    textOfLength("A long note at the limit. ", NOTES_MAX_LENGTH)
  );
}

/**
 * The expenses step (MASTERPLAN 8.1): the bulk of the expenses goes through
 * the expenses repository with one prepared statement in one transaction,
 * split between `admin` and `editor`. These rows write no audit events.
 * `UNUSED_CLASS` keeps no expenses, so it stays deletable.
 */
export function seedExpenses(context: ISeedContext): Promise<void> {
  const db = context.session.db();
  const classIds = new Map(
    listClassOptions(db)
      .filter((option) => option.name !== UNUSED_CLASS)
      .map((option) => [option.name, option.id])
  );
  const users = new Map(listUsers(db).map((user) => [user.username, user.id]));
  const generation: IGeneration = {
    anchor: context.options.anchor,
    unit: 10 ** fractionDigits(context.options.currency),
    classIds,
    authors: [requireId(users, "admin"), requireId(users, "editor")],
    random: createRandom(0x5eed_0007),
  };
  const perMonth = Math.max(1, Math.round(EXPENSES_PER_MONTH * context.scale));
  const count = db.transaction((tx) =>
    insertExpenses(tx, generateExpenses(generation, perMonth))
  );
  context.count("expenses", count);
  return Promise.resolve();
}
