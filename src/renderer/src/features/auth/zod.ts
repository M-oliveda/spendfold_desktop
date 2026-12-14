import { recoveryKeySchema } from "@shared/recovery-key.ts";
import {
  newPasswordSchema,
  normalizePassword,
  passwordInputSchema,
  passwordMatchesUsername,
  signInSchema,
} from "@shared/schemas/auth.ts";
import { z } from "@shared/zod.ts";

// Form schemas (deviation V8): the shared schemas, plus what only a form
// needs, such as typing a new password twice.

export { signInSchema };

const confirmSchema = z.string().transform(normalizePassword);

/** The recovery form: the shared input plus the repeated password. */
export const recoverFormSchema = z
  .strictObject({
    recoveryKey: recoveryKeySchema,
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, { error: "required" })
      .max(64),
    newPassword: newPasswordSchema,
    confirmPassword: confirmSchema,
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    error: "passwordsDiffer",
    path: ["confirmPassword"],
  })
  .refine(
    (value) => !passwordMatchesUsername(value.newPassword, value.username),
    { error: "passwordIsUsername", path: ["newPassword"] }
  );

/** What the recovery form holds. */
export type RecoverFormValues = z.input<typeof recoverFormSchema>;

/**
 * The password form: the current password and the new one twice; the new
 * one must differ from the current one. That it differs from the username
 * is checked on submit, where the username is known.
 */
export const changePasswordFormSchema = z
  .strictObject({
    currentPassword: passwordInputSchema,
    newPassword: newPasswordSchema,
    confirmPassword: confirmSchema,
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    error: "passwordsDiffer",
    path: ["confirmPassword"],
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    error: "passwordUnchanged",
    path: ["newPassword"],
  });

/** What the password form holds. */
export type ChangePasswordFormValues = z.input<typeof changePasswordFormSchema>;
