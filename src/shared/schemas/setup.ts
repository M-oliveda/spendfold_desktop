import { currencySchema } from "../currencies.ts";
import { RECOVERY_KEY_GROUP_COUNT } from "../recovery-key.ts";
import { z } from "../zod.ts";
import {
  displayNameSchema,
  newPasswordSchema,
  passwordMatchesUsername,
  usernameSchema,
} from "./auth.ts";

/** Groups of the recovery key the admin retypes in the wizard. */
export const CONFIRM_GROUP_COUNT = 2;

const groupIndexSchema = z
  .int()
  .min(0)
  .max(RECOVERY_KEY_GROUP_COUNT - 1);

/**
 * `setup:prepare` (MASTERPLAN 4.6): the recovery key, shown once, and which
 * of its groups (0-based) the admin must retype. Nothing is written yet.
 */
export const setupPrepareSchema = z.strictObject({
  recoveryKey: z.string(),
  confirmGroups: z.tuple([groupIndexSchema, groupIndexSchema]),
});

/** What `setup:prepare` returns. */
export type SetupPrepare = z.infer<typeof setupPrepareSchema>;

/** The first admin account, as the wizard collects it. */
export const adminAccountSchema = z
  .strictObject({
    username: usernameSchema,
    displayName: displayNameSchema,
    password: newPasswordSchema,
  })
  .refine((value) => !passwordMatchesUsername(value.password, value.username), {
    error: "passwordIsUsername",
    path: ["password"],
  });

/** The first admin account. */
export type AdminAccountInput = z.input<typeof adminAccountSchema>;

/**
 * `setup:complete`: everything the wizard collected. Language and theme are
 * already saved through `preferences:update`. `confirmation` holds the two
 * retyped groups, in the order `setup:prepare` asked for them.
 */
export const setupCompleteSchema = z.strictObject({
  currency: currencySchema,
  admin: adminAccountSchema,
  confirmation: z.tuple([z.string().max(16), z.string().max(16)]),
});

/** What the wizard sends to finish. */
export type SetupCompleteInput = z.input<typeof setupCompleteSchema>;
