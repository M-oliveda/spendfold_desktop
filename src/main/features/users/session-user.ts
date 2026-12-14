import type { SessionUser } from "../../../shared/schemas/auth.ts";
import type { UserRow } from "../../../shared/schemas/users.ts";

/** The session's view of an account row. */
export function toSessionUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: row.role,
    mustChangePassword: row.mustChangePassword,
  };
}
