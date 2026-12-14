import { z } from "../zod.ts";

// Lists filter, sort and paginate in SQL (MASTERPLAN 4.3); these are the
// parts every list query and page share. Families and classes use them in
// Phase 6, expenses in Phase 7.

/** Rows per page a list offers (owner decision, Phase 6). */
export const PAGE_SIZES = [25, 50, 100] as const;

/** A page size. */
export type PageSize = (typeof PAGE_SIZES)[number];

/** The page size of a list that has not been changed. */
export const DEFAULT_PAGE_SIZE: PageSize = 25;

/** Longest search text, in characters. */
export const SEARCH_MAX_LENGTH = 80;

/** Sort order. */
export const sortDirectionSchema = z.enum(["asc", "desc"]);

/** Sort order. */
export type SortDirection = z.infer<typeof sortDirectionSchema>;

/** A 1-based page number. */
export const pageNumberSchema = z.int().min(1).max(1_000_000).default(1);

/** One of {@link PAGE_SIZES}. */
export const pageSizeSchema = z.literal(PAGE_SIZES).default(DEFAULT_PAGE_SIZE);

/**
 * Search text: trimmed and NFC-normalized; empty means no search. It is
 * matched as plain text (`%` and `_` are escaped in SQL).
 */
export const searchSchema = z
  .string()
  .max(SEARCH_MAX_LENGTH * 4)
  .transform((value) => value.normalize("NFC").trim())
  .pipe(z.string().max(SEARCH_MAX_LENGTH))
  .optional()
  .transform((value) => (value === "" ? undefined : value));

/** A positive row id. */
export const rowIdSchema = z.int().positive();

/** One page of rows and the number of rows on every page. */
export function pagedSchema<Row extends z.ZodType>(
  row: Row
): z.ZodObject<{
  rows: z.ZodArray<Row>;
  total: z.ZodInt;
  page: z.ZodInt;
  pageSize: z.ZodLiteral<PageSize>;
}> {
  return z.strictObject({
    rows: z.array(row),
    total: z.int().min(0),
    page: z.int().min(1),
    pageSize: z.literal(PAGE_SIZES),
  });
}

/** One page of rows. */
export interface IPage<Row> {
  readonly rows: Row[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: PageSize;
}

/** What a CSV export reports: `false` when the save dialog was cancelled. */
export const exportResultSchema = z.strictObject({ saved: z.boolean() });

/** What a CSV export reports. */
export type ExportResult = z.infer<typeof exportResultSchema>;
