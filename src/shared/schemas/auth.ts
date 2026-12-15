import { recoveryKeySchema } from "../recovery-key.ts";
import { roleSchema } from "../roles.ts";
import { z } from "../zod.ts";

// Accounts and sessions (MASTERPLAN 4.5). Custom messages are keys of
// `app:validation.*`, which forms translate; over IPC only the issue's path
// and code travel, never the value.

/** Shortest new password, in characters (O5, owner decision Phase 5). */
export const PASSWORD_MIN_LENGTH = 12;

/** Longest new password, in characters (O5). */
export const PASSWORD_MAX_LENGTH = 256;

/**
 * Longest password accepted at sign-in, in UTF-16 units: a bound on the work
 * a call can ask for, above any password the policy allows.
 */
const PASSWORD_INPUT_MAX = 1024;

/** Characters (code points, not UTF-16 units) in `value`. */
export function characterCount(value: string): number {
  return Array.from(value).length;
}

/**
 * Normalizes a password to Unicode NFC, so the same password typed on two
 * systems that compose accents differently derives the same key.
 */
export function normalizePassword(value: string): string {
  return value.normalize("NFC");
}

/** Tells whether a password is the username, ignoring case (O5). */
export function passwordMatchesUsername(
  password: string,
  username: string
): boolean {
  return (
    normalizePassword(password).toLowerCase() === username.trim().toLowerCase()
  );
}

/** Any existing password, as typed at sign-in or to confirm an action. */
export const passwordInputSchema = z
  .string()
  .min(1, { error: "required" })
  .max(PASSWORD_INPUT_MAX, { error: "passwordTooLong" })
  .transform(normalizePassword);

/**
 * A new password (O5, NIST SP 800-63B style): 12 to 256 characters, any
 * characters, no composition rules. That it differs from the username is
 * checked where both are known.
 */
export const newPasswordSchema = z
  .string()
  .max(PASSWORD_INPUT_MAX, { error: "passwordTooLong" })
  .transform(normalizePassword)
  .refine((value) => characterCount(value) >= PASSWORD_MIN_LENGTH, {
    error: "passwordTooShort",
  })
  .refine((value) => characterCount(value) <= PASSWORD_MAX_LENGTH, {
    error: "passwordTooLong",
  });

/**
 * A username: 3 to 32 characters, letters, digits, `.`, `_` and `-`,
 * starting with a letter or digit. Stored lowercase, so the keyring and the
 * database match it exactly (D11-style uniqueness without regard to case).
 */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/u, { error: "usernameFormat" });

/** A display name: 1 to 80 characters after trimming. */
export const displayNameSchema = z
  .string()
  .trim()
  .min(1, { error: "required" })
  .max(80, { error: "displayNameTooLong" });

/** The signed-in account, as the renderer sees it. */
export const sessionUserSchema = z.strictObject({
  id: z.int().positive(),
  username: z.string(),
  displayName: z.string(),
  role: roleSchema,
  mustChangePassword: z.boolean(),
});

/** The signed-in account. */
export type SessionUser = z.infer<typeof sessionUserSchema>;

/**
 * Where the app stands (`session:getState`): first run, locked, signed in,
 * or a data folder with only one of its two files (never repaired
 * automatically, so nothing is ever deleted).
 */
export const sessionStateSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("setup") }),
  z.strictObject({ status: z.literal("locked") }),
  z.strictObject({ status: z.literal("incomplete") }),
  z.strictObject({ status: z.literal("unlocked"), user: sessionUserSchema }),
]);

/** Where the app stands. */
export type SessionState = z.infer<typeof sessionStateSchema>;

/** Why the session locked (`session:locked`). */
export const LOCK_REASONS = ["manual", "idle", "power", "import"] as const;

/** Why the session locked. */
export type LockReason = (typeof LOCK_REASONS)[number];

/** The `session:locked` event. */
export const sessionLockedSchema = z.strictObject({
  reason: z.enum(LOCK_REASONS),
});

/**
 * Sign-in (`auth:signIn`). The username is only trimmed and lowercased: an
 * old account keeps working even if the format rules change.
 */
export const signInSchema = z.strictObject({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, { error: "required" })
    .max(64),
  password: passwordInputSchema,
});

/** Sign-in input. */
export type SignInInput = z.input<typeof signInSchema>;

/** Changing one's own password (`auth:changePassword`). */
export const changePasswordSchema = z
  .strictObject({
    currentPassword: passwordInputSchema,
    newPassword: newPasswordSchema,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    error: "passwordUnchanged",
    path: ["newPassword"],
  });

/** Changing one's own password. */
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;

/**
 * Resetting an admin's password with the recovery key (`auth:recover`).
 */
export const recoverSchema = z
  .strictObject({
    recoveryKey: recoveryKeySchema,
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, { error: "required" })
      .max(64),
    newPassword: newPasswordSchema,
  })
  .refine(
    (value) => !passwordMatchesUsername(value.newPassword, value.username),
    { error: "passwordIsUsername", path: ["newPassword"] }
  );

/** Recovery input. */
export type RecoverInput = z.input<typeof recoverSchema>;
