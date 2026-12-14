import {
  familyCreateSchema,
  familyListQuerySchema,
} from "@shared/schemas/family.ts";

import type { z } from "@shared/zod.ts";

// Form schemas of the Families screen (deviation V8).

export { familyListQuerySchema };

/** The family form: name and description (the id comes from the row). */
export const familyFormSchema = familyCreateSchema;

/** What the family form holds. */
export type FamilyFormValues = z.input<typeof familyFormSchema>;

/** What the family form submits. */
export type FamilyFormOutput = z.output<typeof familyFormSchema>;
