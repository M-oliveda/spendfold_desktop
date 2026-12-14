import {
  normalizePassword,
  passwordMatchesUsername,
} from "@shared/schemas/auth.ts";
import { adminAccountSchema } from "@shared/schemas/setup.ts";
import { z } from "@shared/zod.ts";

// Form schemas of the wizard (deviation V8): the shared admin account plus
// the repeated password.

/** The admin account step. */
export const adminFormSchema = z
  .strictObject({
    ...adminAccountSchema.shape,
    confirmPassword: z.string().transform(normalizePassword),
  })
  .refine((value) => value.password === value.confirmPassword, {
    error: "passwordsDiffer",
    path: ["confirmPassword"],
  })
  .refine((value) => !passwordMatchesUsername(value.password, value.username), {
    error: "passwordIsUsername",
    path: ["password"],
  });

/** What the account step holds. */
export type AdminFormValues = z.input<typeof adminFormSchema>;

/** The admin account as the wizard sends it. */
export type AdminAccount = z.output<typeof adminAccountSchema>;
