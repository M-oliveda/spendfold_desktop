import { roleSchema } from "../roles.ts";
import { z } from "../zod.ts";
import {
  displayNameSchema,
  newPasswordSchema,
  passwordInputSchema,
  passwordMatchesUsername,
  usernameSchema,
} from "./auth.ts";

// User management (MASTERPLAN 4.5, 4.6 `/users`, admin only).

const userIdSchema = z.int().positive();

/** One account as the Users screen lists it; never any key material. */
export const userRowSchema = z.strictObject({
  id: userIdSchema,
  username: z.string(),
  displayName: z.string(),
  role: roleSchema,
  isActive: z.boolean(),
  mustChangePassword: z.boolean(),
  /** ISO 8601 UTC, or `null` before the first sign-in. */
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
});

/** One account. */
export type UserRow = z.infer<typeof userRowSchema>;

/** `users:list`. */
export const userListSchema = z.array(userRowSchema);

/**
 * `users:create`: the new account gets a temporary password and must change
 * it at its first sign-in.
 */
export const userCreateSchema = z
  .strictObject({
    username: usernameSchema,
    displayName: displayNameSchema,
    role: roleSchema,
    temporaryPassword: newPasswordSchema,
  })
  .refine(
    (value) =>
      !passwordMatchesUsername(value.temporaryPassword, value.username),
    { error: "passwordIsUsername", path: ["temporaryPassword"] }
  );

/** A new account. */
export type UserCreateInput = z.input<typeof userCreateSchema>;

/** `users:update`: the display name, the role, or both. */
export const userUpdateSchema = z
  .strictObject({
    id: userIdSchema,
    displayName: displayNameSchema.optional(),
    role: roleSchema.optional(),
  })
  .refine(
    (value) => value.displayName !== undefined || value.role !== undefined,
    { error: "nothingToUpdate" }
  );

/** A change to an account. */
export type UserUpdateInput = z.input<typeof userUpdateSchema>;

/**
 * `users:setActive`. Deactivating removes the account's keyring entry, so
 * reactivating needs a new temporary password.
 */
export const userSetActiveSchema = z.discriminatedUnion("active", [
  z.strictObject({ id: userIdSchema, active: z.literal(false) }),
  z.strictObject({
    id: userIdSchema,
    active: z.literal(true),
    temporaryPassword: newPasswordSchema,
  }),
]);

/** Activating or deactivating an account. */
export type UserSetActiveInput = z.input<typeof userSetActiveSchema>;

/** `users:resetPassword`: a temporary password to change at next sign-in. */
export const userResetPasswordSchema = z.strictObject({
  id: userIdSchema,
  temporaryPassword: newPasswordSchema,
});

/** A password reset. */
export type UserResetPasswordInput = z.input<typeof userResetPasswordSchema>;

/**
 * `users:regenerateRecoveryKey`: the admin confirms with their own password,
 * so an unlocked, unattended window cannot be used to plant a new key.
 */
export const regenerateRecoveryKeySchema = z.strictObject({
  currentPassword: passwordInputSchema,
});

/** Confirming a new recovery key. */
export type RegenerateRecoveryKeyInput = z.input<
  typeof regenerateRecoveryKeySchema
>;

/** The new recovery key, shown once. */
export const recoveryKeyResultSchema = z.strictObject({
  recoveryKey: z.string(),
});
