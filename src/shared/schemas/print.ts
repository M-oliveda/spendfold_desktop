import { PAPER_SIZES } from "../paper.ts";
import { z } from "../zod.ts";
import { languageSchema } from "./app.ts";
import { expenseFilterFields, rangesInOrder } from "./expense.ts";
import { rowIdSchema } from "./paging.ts";
import { reportQueryChecks, reportQueryFields } from "./report.ts";

// Printing and PDF (MASTERPLAN 4.8, D22). The page asks for a printout by
// its filters only; main reads the rows and totals itself and hands the
// hidden print window a model whose text is already formatted (owner
// decision, Phase 8).

/** The most rows one printout holds (owner decision, Phase 8). */
export const MAX_PRINT_ROWS = 5000;

/** What to do with the printout. */
export const PRINT_ACTIONS = ["print", "pdf"] as const;

/** Print through the system dialog, or save a PDF. */
export type PrintAction = (typeof PRINT_ACTIONS)[number];

/** Paper orientation, chosen by the user. */
export const ORIENTATIONS = ["portrait", "landscape"] as const;

/** Paper orientation. */
export type Orientation = (typeof ORIENTATIONS)[number];

const printOptionFields = {
  action: z.enum(PRINT_ACTIONS),
  orientation: z.enum(ORIENTATIONS),
};

/**
 * `print:expenses`: the Expenses list's filters and sort, without the rows
 * hidden from print (D30).
 */
export const printExpensesSchema = z
  .strictObject({
    ...expenseFilterFields,
    ...printOptionFields,
    hiddenIds: z.array(rowIdSchema).max(MAX_PRINT_ROWS).default([]),
  })
  .refine(rangesInOrder, { error: "rangeReversed" });

/** An Expenses printout. */
export type PrintExpensesInput = z.input<typeof printExpensesSchema>;

/** `print:report`: a report's query. */
export const printReportSchema = reportQueryChecks(
  z.strictObject({ ...reportQueryFields, ...printOptionFields })
);

/** A report printout. */
export type PrintReportInput = z.input<typeof printReportSchema>;

/** What a printout reports: `false` when the user cancelled. */
export const printResultSchema = z.strictObject({ done: z.boolean() });

/** What a printout reports. */
export type PrintResult = z.infer<typeof printResultSchema>;

const textSchema = z.string().max(2000);

/** How a printed column's text wraps. */
export const PRINT_WRAPS = ["none", "words", "anywhere"] as const;

/** How a printed column's text wraps. */
export type PrintWrap = (typeof PRINT_WRAPS)[number];

/** One column of the printed table. */
const printColumnSchema = z.strictObject({
  label: textSchema,
  /** Numbers line up at the end. */
  align: z.enum(["start", "end"]),
  /**
   * How the column's text wraps: `none` keeps dates and numbers on one
   * line, `words` wraps names only between words, and `anywhere` marks the
   * free-text column that takes the width left over and may break a long
   * word.
   */
  wrap: z.enum(PRINT_WRAPS),
});

/** One label and value of the summary under the table. */
const printSummaryItemSchema = z.strictObject({
  label: textSchema,
  value: textSchema,
});

/**
 * `printout:getModel`: everything the print page shows, already
 * translated and formatted by main in the app's language and the OS
 * regional format, so the page only lays it out.
 */
export const printModelSchema = z.strictObject({
  /** The `lang` of the page. */
  language: languageSchema,
  paper: z.enum(PAPER_SIZES),
  orientation: z.enum(ORIENTATIONS),
  /** The report title from Settings (MASTERPLAN 4.3). */
  title: textSchema,
  /** "Expenses", "Report by family"… */
  heading: textSchema,
  /** Period, filters and generation date, one per line. */
  details: z.array(textSchema).max(20),
  /** The table's caption, for assistive technology in the PDF. */
  caption: textSchema,
  columns: z.array(printColumnSchema).min(1).max(12),
  rows: z.array(z.array(textSchema)).max(MAX_PRINT_ROWS),
  summary: z.array(printSummaryItemSchema).max(10),
  /** "3 rows hidden from print", or `null`. */
  note: textSchema.nullable(),
  /** Shown when there are no rows. */
  empty: textSchema,
});

/** A printout's content. */
export type PrintModel = z.infer<typeof printModelSchema>;
