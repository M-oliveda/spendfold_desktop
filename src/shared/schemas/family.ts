import { z } from "../zod.ts";
import { characterCount } from "./auth.ts";
import {
  pagedSchema,
  pageNumberSchema,
  pageSizeSchema,
  rowIdSchema,
  searchSchema,
  sortDirectionSchema,
} from "./paging.ts";

// Families (MASTERPLAN 4.3, 4.6 `/families`). Custom messages are keys of
// `app:validation.*`.

/** Longest family or class name, in characters (MASTERPLAN 4.3). */
export const NAME_MAX_LENGTH = 80;

/** Longest family or class description, in characters (MASTERPLAN 4.3). */
export const DESCRIPTION_MAX_LENGTH = 500;

/** Trims and NFC-normalizes text typed in a form. */
function clean(value: string): string {
  return value.normalize("NFC").trim();
}

/**
 * A family or class name: 1 to 80 characters (code points, like SQLite's
 * `length()`) after trimming. Uniqueness without regard to case (D11) is
 * checked by the service.
 */
export const catalogNameSchema = z
  .string()
  .max(NAME_MAX_LENGTH * 4, { error: "nameTooLong" })
  .transform(clean)
  .refine((value) => value.length > 0, { error: "required" })
  .refine((value) => characterCount(value) <= NAME_MAX_LENGTH, {
    error: "nameTooLong",
  });

/** An optional description: up to 500 characters; empty becomes `null`. */
export const descriptionSchema = z
  .string()
  .max(DESCRIPTION_MAX_LENGTH * 4, { error: "descriptionTooLong" })
  .nullable()
  .optional()
  .transform((value) => {
    const text = clean(value ?? "");
    return text === "" ? null : text;
  })
  .refine(
    (value) =>
      value === null || characterCount(value) <= DESCRIPTION_MAX_LENGTH,
    { error: "descriptionTooLong" }
  );

/** The columns the Families list sorts by. */
export const FAMILY_SORTS = ["name", "classCount", "expenseCount"] as const;

/** A Families sort column. */
export type FamilySort = (typeof FAMILY_SORTS)[number];

const familyFilterFields = {
  search: searchSchema,
  sort: z.enum(FAMILY_SORTS).default("name"),
  direction: sortDirectionSchema.default("asc"),
};

/** `families:list`. */
export const familyListQuerySchema = z.strictObject({
  ...familyFilterFields,
  page: pageNumberSchema,
  pageSize: pageSizeSchema,
});

/** A Families list query. */
export type FamilyListQuery = z.input<typeof familyListQuerySchema>;

/** `families:exportCsv`: the list's search and sort, every page. */
export const familyExportSchema = z.strictObject(familyFilterFields);

/** A Families export. */
export type FamilyExportInput = z.input<typeof familyExportSchema>;

/** One family as the list shows it, with its usage counts. */
export const familyRowSchema = z.strictObject({
  id: rowIdSchema,
  name: z.string(),
  description: z.string().nullable(),
  classCount: z.int().min(0),
  expenseCount: z.int().min(0),
  /** ISO 8601 UTC. */
  createdAt: z.string(),
  /** ISO 8601 UTC. */
  updatedAt: z.string(),
});

/** One family. */
export type FamilyRow = z.infer<typeof familyRowSchema>;

/** `families:list`. */
export const familyPageSchema = pagedSchema(familyRowSchema);

/** One family for a select: id and name. */
export const familyOptionSchema = z.strictObject({
  id: rowIdSchema,
  name: z.string(),
});

/** One family for a select. */
export type FamilyOption = z.infer<typeof familyOptionSchema>;

/** `families:options`: every family, by name. */
export const familyOptionsSchema = z.array(familyOptionSchema);

/** `families:create`. */
export const familyCreateSchema = z.strictObject({
  name: catalogNameSchema,
  description: descriptionSchema,
});

/** A new family. */
export type FamilyCreateInput = z.input<typeof familyCreateSchema>;

/** `families:update`: the name and the description, both replaced. */
export const familyUpdateSchema = z.strictObject({
  id: rowIdSchema,
  name: catalogNameSchema,
  description: descriptionSchema,
});

/** A change to a family. */
export type FamilyUpdateInput = z.input<typeof familyUpdateSchema>;

/** `families:delete` and `classes:delete`. */
export const deleteByIdSchema = z.strictObject({ id: rowIdSchema });

/** Deleting a family or a class. */
export type DeleteByIdInput = z.input<typeof deleteByIdSchema>;
