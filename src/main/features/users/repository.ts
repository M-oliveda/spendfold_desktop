import { and, asc, eq, ne } from "drizzle-orm";

import { users } from "../../db/schema.ts";

import type { Role } from "../../../shared/roles.ts";
import type { UserRow } from "../../../shared/schemas/users.ts";
import type { DbExecutor } from "../../db/client.ts";

/** The columns every read selects (MASTERPLAN 4.3: explicit columns). */
const ROW = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  role: users.role,
  isActive: users.isActive,
  mustChangePassword: users.mustChangePassword,
  lastLoginAt: users.lastLoginAt,
  createdAt: users.createdAt,
};

/** A new account's row. */
export interface INewUser {
  readonly username: string;
  readonly displayName: string;
  readonly role: Role;
  readonly mustChangePassword: boolean;
  /** ISO 8601 UTC. */
  readonly now: string;
}

/** Every account, by username. */
export function listUsers(db: DbExecutor): UserRow[] {
  return db.select(ROW).from(users).orderBy(asc(users.username)).all();
}

/** One account by id. */
export function findUserById(db: DbExecutor, id: number): UserRow | undefined {
  return db.select(ROW).from(users).where(eq(users.id, id)).get();
}

/** One account by username (stored lowercase). */
export function findUserByUsername(
  db: DbExecutor,
  username: string
): UserRow | undefined {
  return db.select(ROW).from(users).where(eq(users.username, username)).get();
}

/** Inserts an account and returns its id. */
export function insertUser(db: DbExecutor, user: INewUser): number {
  const row = db
    .insert(users)
    .values({
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      isActive: true,
      createdAt: user.now,
      updatedAt: user.now,
    })
    .returning({ id: users.id })
    .get();
  return row.id;
}

/** The columns a change may set. */
export interface IUserPatch {
  readonly displayName?: string;
  readonly role?: Role;
  readonly isActive?: boolean;
  readonly mustChangePassword?: boolean;
  readonly lastLoginAt?: string;
}

/** Changes an account; `now` becomes its `updated_at`. */
export function updateUser(
  db: DbExecutor,
  id: number,
  patch: IUserPatch,
  now: string
): void {
  db.update(users)
    .set({ ...patch, updatedAt: now })
    .where(eq(users.id, id))
    .run();
}

/** Active admins other than `exceptId` (for the last-admin rule). */
export function countOtherActiveAdmins(
  db: DbExecutor,
  exceptId: number
): number {
  // A handful of accounts: counting the ids is simpler than an aggregate.
  return db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.role, "ADMIN"),
        eq(users.isActive, true),
        ne(users.id, exceptId)
      )
    )
    .all().length;
}
