import { z } from "../zod.ts";
import { catalogNameSchema, descriptionSchema } from "./family.ts";
import {
  pagedSchema,
  pageNumberSchema,
  pageSizeSchema,
  rowIdSchema,
  searchSchema,
  sortDirectionSchema,
} from "./paging.ts";

// Classes (MASTERPLAN 4.3, 4.6 `/classes`). A class belongs to one family;
// an expense's family comes from its class.

/** The columns the Classes list sorts by. */
export const CLASS_SORTS = ["name", "family", "expenseCount"] as const;

/** A Classes sort column. */
export type ClassSort = (typeof CLASS_SORTS)[number];

const classFilterFields = {
  search: searchSchema,
  /** Only the classes of this family. */
  familyId: rowIdSchema.optional(),
  sort: z.enum(CLASS_SORTS).default("name"),
  direction: sortDirectionSchema.default("asc"),
};

/** `classes:list`. */
export const classListQuerySchema = z.strictObject({
  ...classFilterFields,
  page: pageNumberSchema,
  pageSize: pageSizeSchema,
});

/** A Classes list query. */
export type ClassListQuery = z.input<typeof classListQuerySchema>;

/** `classes:exportCsv`: the list's search, filter and sort, every page. */
export const classExportSchema = z.strictObject(classFilterFields);

/** A Classes export. */
export type ClassExportInput = z.input<typeof classExportSchema>;

/** One class as the list shows it, with its family and usage count. */
export const classRowSchema = z.strictObject({
  id: rowIdSchema,
  name: z.string(),
  description: z.string().nullable(),
  familyId: rowIdSchema,
  familyName: z.string(),
  expenseCount: z.int().min(0),
  /** ISO 8601 UTC. */
  createdAt: z.string(),
  /** ISO 8601 UTC. */
  updatedAt: z.string(),
});

/** One class. */
export type ClassRow = z.infer<typeof classRowSchema>;

/** `classes:list`. */
export const classPageSchema = pagedSchema(classRowSchema);

/** One class for a picker: id, name and its family (to group by). */
export const classOptionSchema = z.strictObject({
  id: rowIdSchema,
  name: z.string(),
  familyId: rowIdSchema,
  familyName: z.string(),
});

/** One class for a picker. */
export type ClassOption = z.infer<typeof classOptionSchema>;

/** `classes:options`: every class, by family name, then class name. */
export const classOptionsSchema = z.array(classOptionSchema);

/** `classes:create`. */
export const classCreateSchema = z.strictObject({
  familyId: rowIdSchema,
  name: catalogNameSchema,
  description: descriptionSchema,
});

/** A new class. */
export type ClassCreateInput = z.input<typeof classCreateSchema>;

/**
 * `classes:update`: every field replaced. A new `familyId` moves the class,
 * and its expenses with it (owner decision, Phase 6).
 */
export const classUpdateSchema = z.strictObject({
  id: rowIdSchema,
  familyId: rowIdSchema,
  name: catalogNameSchema,
  description: descriptionSchema,
});

/** A change to a class. */
export type ClassUpdateInput = z.input<typeof classUpdateSchema>;
