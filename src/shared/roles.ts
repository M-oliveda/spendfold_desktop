import { z } from "./zod.ts";

/** Account roles, from least to most privileged (MASTERPLAN 4.5). */
export const ROLES = ["VIEWER", "EDITOR", "ADMIN"] as const;

/** An account role. */
export type Role = (typeof ROLES)[number];

/** Validates a role. */
export const roleSchema = z.enum(ROLES);

/**
 * Tells whether an account with role `actual` may do what `required` allows.
 * Roles are ordered, so an `ADMIN` can do everything an `EDITOR` can.
 */
export function hasRole(actual: Role, required: Role): boolean {
  return ROLES.indexOf(actual) >= ROLES.indexOf(required);
}
