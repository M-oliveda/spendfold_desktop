import { AppError } from "./app-error.ts";

import type { ErrorName } from "../../shared/errors.ts";

/** Constraint failures the services turn into stable error codes. */
export type ConstraintFailure = "unique" | "foreignKey";

const CODES: Readonly<Record<string, ConstraintFailure>> = {
  SQLITE_CONSTRAINT_UNIQUE: "unique",
  SQLITE_CONSTRAINT_FOREIGNKEY: "foreignKey",
};

/** Error causes followed before giving up; a cycle cannot loop forever. */
const MAX_DEPTH = 4;

/**
 * The constraint a database error broke, or `undefined`. better-sqlite3 sets
 * `code` on its `SqliteError`
 * (https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md#class-sqliteerror),
 * and Drizzle may wrap it in a `DrizzleQueryError` whose `cause` is the
 * original, so causes are followed too.
 */
export function constraintFailure(
  error: unknown
): ConstraintFailure | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < MAX_DEPTH && current !== undefined; depth += 1) {
    const code: unknown = Reflect.get(Object(current), "code");
    if (typeof code === "string" && Object.hasOwn(CODES, code)) {
      return CODES[code];
    }
    current = Reflect.get(Object(current), "cause");
  }
  return undefined;
}

/**
 * Runs `write` and turns a broken constraint into the stable error that
 * `codes` names for it; anything else is rethrown as it is. Services check
 * uniqueness and use first, so this is the backstop for what they miss
 * (MASTERPLAN 4.3: the database enforces D10 and D11 too).
 */
export function withConstraintErrors<T>(
  codes: Readonly<Partial<Record<ConstraintFailure, ErrorName>>>,
  write: () => T
): T {
  try {
    return write();
  } catch (error) {
    const failure = constraintFailure(error);
    const name = failure === undefined ? undefined : codes[failure];
    if (name === undefined) {
      throw error;
    }
    throw new AppError(name, { cause: error });
  }
}
