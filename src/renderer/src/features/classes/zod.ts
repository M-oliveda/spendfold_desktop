import {
  classCreateSchema,
  classListQuerySchema,
} from "@shared/schemas/class.ts";

import type { z } from "@shared/zod.ts";

// Form schemas of the Classes screen (deviation V8).

export { classListQuerySchema };

/** The class form: family, name and description (the id comes from the row). */
export const classFormSchema = classCreateSchema;

/** What the class form holds; `familyId` is 0 until one is chosen. */
export type ClassFormValues = z.input<typeof classFormSchema>;

/** What the class form submits. */
export type ClassFormOutput = z.output<typeof classFormSchema>;
