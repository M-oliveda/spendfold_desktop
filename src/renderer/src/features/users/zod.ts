import {
  regenerateRecoveryKeySchema,
  userCreateSchema,
  userResetPasswordSchema,
  userUpdateSchema,
} from "@shared/schemas/users.ts";
import { z } from "@shared/zod.ts";

// Form schemas of the Users screen (deviation V8).

export { regenerateRecoveryKeySchema, userCreateSchema, userUpdateSchema };

/** A temporary password, for a reset or a reactivation. */
export const temporaryPasswordFormSchema = userResetPasswordSchema.pick({
  temporaryPassword: true,
});

/** What the temporary password form holds. */
export type TemporaryPasswordValues = z.input<
  typeof temporaryPasswordFormSchema
>;

/** The edit form: name and role (the id comes from the row). */
export const userEditFormSchema = z.strictObject({
  displayName: userUpdateSchema.shape.displayName.unwrap(),
  role: userUpdateSchema.shape.role.unwrap(),
});

/** What the edit form holds. */
export type UserEditValues = z.input<typeof userEditFormSchema>;
