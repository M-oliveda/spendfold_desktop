import { ERROR_CODES } from "@shared/errors.ts";

import type { ErrorCode } from "@shared/errors.ts";

/** The ranges of the error codes (MASTERPLAN 4.9), in order. */
export const ERROR_GROUPS = [
  "storage",
  "validation",
  "auth",
  "files",
  "backup",
  "unexpected",
] as const;

/** A range of error codes. */
export type ErrorGroup = (typeof ERROR_GROUPS)[number];

const GROUP_BY_DIGIT: Readonly<Record<string, ErrorGroup>> = {
  "1": "storage",
  "2": "validation",
  "3": "auth",
  "4": "files",
  "5": "backup",
  "9": "unexpected",
};

/**
 * The range of a code, from its first digit (`SPF-3004` → `auth`).
 *
 * @throws Error for a code outside the ranges; codes are constants, so
 *   this is a programming error.
 */
export function errorGroupOf(code: string): ErrorGroup {
  const group = GROUP_BY_DIGIT[code.charAt(4)];
  if (group === undefined) {
    throw new Error(`No range for error code ${code}`);
  }
  return group;
}

/** Every error code, sorted and grouped by range for the help page. */
export function groupedErrorCodes(): readonly {
  readonly group: ErrorGroup;
  readonly codes: readonly ErrorCode[];
}[] {
  const codes = Object.values(ERROR_CODES).toSorted();
  return ERROR_GROUPS.map((group) => ({
    group,
    codes: codes.filter((code) => errorGroupOf(code) === group),
  }));
}
