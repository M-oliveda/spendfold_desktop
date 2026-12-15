import { appDateSchema, isoDateSchema } from "../dates.ts";
import { MAX_AMOUNT_MINOR } from "../money.ts";
import { z } from "../zod.ts";
import { attachmentMetaSchema, attachmentUploadsSchema } from "./attachment.ts";
import { characterCount } from "./auth.ts";
import {
  pagedSchema,
  pageNumberSchema,
  pageSizeSchema,
  rowIdSchema,
  searchSchema,
  sortDirectionSchema,
} from "./paging.ts";

import type { IPage } from "./paging.ts";

// Expenses (MASTERPLAN 4.3, 4.6 `/expenses`). Amounts are whole minor units
// of the app-wide currency (D12); dates are ISO `YYYY-MM-DD` (D13). Custom
// messages are keys of `app:validation.*`.

/** Longest receipt number, in characters (MASTERPLAN 4.3). */
export const RECEIPT_NUMBER_MAX_LENGTH = 64;

/** Longest note, in characters (MASTERPLAN 4.3). */
export const NOTES_MAX_LENGTH = 1000;

/** An amount: 1 to 10^15 minor units. */
export const amountMinorSchema = z.int().min(1).max(MAX_AMOUNT_MINOR);

/** A bound of the amount filter, in minor units. */
const amountBoundSchema = z.int().min(0).max(MAX_AMOUNT_MINOR).optional();

/**
 * Optional text: NFC-normalized, line breaks as `\n`, and trimmed; empty
 * becomes `null`. Each field then limits its length in characters (code
 * points, like SQLite's `length()`); the raw cap only stops huge input
 * before it is normalized.
 */
const optionalTextSchema = z
  .string()
  .max(NOTES_MAX_LENGTH * 4)
  .nullable()
  .optional()
  .transform((value) => {
    const text = (value ?? "")
      .normalize("NFC")
      .replaceAll(/\r\n?/gu, "\n")
      .trim();
    return text === "" ? null : text;
  });

/** A receipt number (text, D14): up to 64 characters. */
export const receiptNumberSchema = optionalTextSchema.refine(
  (value) =>
    value === null || characterCount(value) <= RECEIPT_NUMBER_MAX_LENGTH,
  { error: "receiptNumberTooLong" }
);

/** Notes: up to 1000 characters, line breaks included. */
export const notesSchema = optionalTextSchema.refine(
  (value) => value === null || characterCount(value) <= NOTES_MAX_LENGTH,
  { error: "notesTooLong" }
);

/** The columns the Expenses list sorts by. */
export const EXPENSE_SORTS = [
  "spentOn",
  "amount",
  "family",
  "class",
  "receiptNumber",
] as const;

/** An Expenses sort column. */
export type ExpenseSort = (typeof EXPENSE_SORTS)[number];

/** The attachment filter: every expense, only with, or only without. */
export const ATTACHMENT_FILTERS = ["any", "with", "without"] as const;

/** An attachment filter. */
export type AttachmentFilter = (typeof ATTACHMENT_FILTERS)[number];

/** The filters and sort an Expenses list, export or printout share. */
export const expenseFilterFields = {
  /** First day of the period, included. */
  from: isoDateSchema,
  /** Last day of the period, included. */
  to: isoDateSchema,
  familyId: rowIdSchema.optional(),
  classId: rowIdSchema.optional(),
  amountMin: amountBoundSchema,
  amountMax: amountBoundSchema,
  attachments: z.enum(ATTACHMENT_FILTERS).default("any"),
  /** Text in the receipt number or the notes. */
  search: searchSchema,
  sort: z.enum(EXPENSE_SORTS).default("spentOn"),
  direction: sortDirectionSchema.default("desc"),
};

/** A filter's ranges must not be reversed. */
export function rangesInOrder(filter: {
  readonly from: string;
  readonly to: string;
  readonly amountMin?: number | undefined;
  readonly amountMax?: number | undefined;
}): boolean {
  return (
    filter.from <= filter.to &&
    (filter.amountMin === undefined ||
      filter.amountMax === undefined ||
      filter.amountMin <= filter.amountMax)
  );
}

/** `expenses:list`. */
export const expenseListQuerySchema = z
  .strictObject({
    ...expenseFilterFields,
    page: pageNumberSchema,
    pageSize: pageSizeSchema,
  })
  .refine(rangesInOrder, { error: "rangeReversed" });

/** An Expenses list query. */
export type ExpenseListQuery = z.input<typeof expenseListQuerySchema>;

/** `expenses:exportCsv`: the list's filters and sort, every page. */
export const expenseExportSchema = z
  .strictObject(expenseFilterFields)
  .refine(rangesInOrder, { error: "rangeReversed" });

/** An Expenses export. */
export type ExpenseExportInput = z.input<typeof expenseExportSchema>;

/** One expense as the list shows it, with its class, family and files. */
export const expenseRowSchema = z.strictObject({
  id: rowIdSchema,
  spentOn: isoDateSchema,
  amountMinor: amountMinorSchema,
  classId: rowIdSchema,
  className: z.string(),
  familyId: rowIdSchema,
  familyName: z.string(),
  receiptNumber: z.string().nullable(),
  notes: z.string().nullable(),
  attachmentCount: z.int().min(0),
  /** ISO 8601 UTC. */
  createdAt: z.string(),
  /** ISO 8601 UTC. */
  updatedAt: z.string(),
});

/** One expense. */
export type ExpenseRow = z.infer<typeof expenseRowSchema>;

/**
 * Totals of every expense matching the filters, not only the page shown
 * (MASTERPLAN 4.6 summary bar). The total is a string of digits: a sum of
 * amounts can pass 2^53, beyond exact JavaScript numbers. The average is
 * computed for display (`averageMinor`).
 */
export const expenseSummarySchema = z.strictObject({
  count: z.int().min(0),
  totalMinor: z.string().regex(/^\d+$/u),
  /** `null` when nothing matches. */
  minMinor: amountMinorSchema.nullable(),
  maxMinor: amountMinorSchema.nullable(),
});

/** Totals of a filtered list. */
export type ExpenseSummary = z.infer<typeof expenseSummarySchema>;

/** `expenses:list`: one page and the totals of every matching expense. */
export const expensePageSchema = pagedSchema(expenseRowSchema).extend({
  summary: expenseSummarySchema,
});

/** One page of expenses with the totals. */
export interface IExpensePage extends IPage<ExpenseRow> {
  readonly summary: ExpenseSummary;
}

/** `expenses:get` and `expenses:delete`. */
export const expenseIdSchema = z.strictObject({ id: rowIdSchema });

/** Which expense. */
export type ExpenseIdInput = z.input<typeof expenseIdSchema>;

/** `expenses:get`: an expense with its attachments, for the side sheet. */
export const expenseDetailSchema = expenseRowSchema.extend({
  attachments: z.array(attachmentMetaSchema),
});

/** An expense with its attachments. */
export type ExpenseDetail = z.infer<typeof expenseDetailSchema>;

const expenseFields = {
  classId: rowIdSchema,
  spentOn: appDateSchema,
  amountMinor: amountMinorSchema,
  receiptNumber: receiptNumberSchema,
  notes: notesSchema,
};

/** `expenses:create`: the expense and its attachments, saved together. */
export const expenseCreateSchema = z.strictObject({
  ...expenseFields,
  attachments: attachmentUploadsSchema,
});

/** A new expense. */
export type ExpenseCreateInput = z.input<typeof expenseCreateSchema>;

/**
 * `expenses:update`: every field replaced, attachments added and removed,
 * in one transaction.
 */
export const expenseUpdateSchema = z.strictObject({
  id: rowIdSchema,
  ...expenseFields,
  addAttachments: attachmentUploadsSchema,
  removeAttachmentIds: z.array(rowIdSchema).max(50).default([]),
});

/** A change to an expense. */
export type ExpenseUpdateInput = z.input<typeof expenseUpdateSchema>;
