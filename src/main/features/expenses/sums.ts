import { sql } from "drizzle-orm";

import type { SQL, SQLWrapper } from "drizzle-orm";

// Exact sums of amounts (ADR 0004). One sum of amounts up to 10^15 can pass
// SQLite's 64-bit integers (`SUM` then fails) and 2^53 (beyond exact
// JavaScript numbers), so the amounts are added in three parts of at most
// six digits each (exact for billions of rows) and combined as a BigInt.
// The Expenses summary, the dashboard and the reports all use it.

/** The three partial sums of an aggregate query. */
export interface IPartialSums {
  readonly high: number;
  readonly middle: number;
  readonly low: number;
}

/** The select fields that add up `amount` in three parts. */
export function partialSums(amount: SQLWrapper): {
  readonly high: SQL<number>;
  readonly middle: SQL<number>;
  readonly low: SQL<number>;
} {
  return {
    high: sql<number>`coalesce(sum(${amount} / 1000000000000), 0)`.mapWith(
      Number
    ),
    middle:
      sql<number>`coalesce(sum((${amount} / 1000000) % 1000000), 0)`.mapWith(
        Number
      ),
    low: sql<number>`coalesce(sum(${amount} % 1000000), 0)`.mapWith(Number),
  };
}

/** 10^6, the size of each part. */
const MILLION = 1_000_000n;

/** The exact total of {@link partialSums}, as a string of digits. */
export function combineSums(sums: IPartialSums): string {
  return (
    (BigInt(sums.high) * MILLION + BigInt(sums.middle)) * MILLION +
    BigInt(sums.low)
  ).toString();
}
