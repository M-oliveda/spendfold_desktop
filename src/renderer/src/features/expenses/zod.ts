import {
  appDateSchema,
  isoDateSchema,
  PERIOD_PRESETS,
  periodRange,
} from "@shared/dates.ts";
import { MAX_AMOUNT_MINOR, toMinor } from "@shared/money.ts";
import {
  ATTACHMENT_FILTERS,
  EXPENSE_SORTS,
  notesSchema,
  receiptNumberSchema,
} from "@shared/schemas/expense.ts";
import {
  pageNumberSchema,
  pageSizeSchema,
  rowIdSchema,
  searchSchema,
  sortDirectionSchema,
} from "@shared/schemas/paging.ts";
import { z } from "@shared/zod.ts";

import type {
  ExpenseExportInput,
  ExpenseListQuery,
} from "@shared/schemas/expense.ts";

// Form and address schemas of the Expenses screen (deviation V8): the
// shared schemas, extended with what only the screen knows (the period
// preset, the amount as typed).

/** The period choices: the presets, or a range the user picks. */
export const PERIOD_CHOICES = [...PERIOD_PRESETS, "custom"] as const;

/** A period choice. */
export type PeriodChoice = (typeof PERIOD_CHOICES)[number];

const amountBound = z.int().min(0).max(MAX_AMOUNT_MINOR).optional();

/**
 * The Expenses list as it sits in the address (`#/expenses?period=…`):
 * the period is a preset, resolved against today when the list loads, or a
 * custom `from`–`to` range (D29: the current month by default). Anything
 * invalid falls back to the defaults.
 */
export const expenseUrlSchema = z
  .strictObject({
    period: z.enum(PERIOD_CHOICES).default("thisMonth"),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    familyId: rowIdSchema.optional(),
    classId: rowIdSchema.optional(),
    amountMin: amountBound,
    amountMax: amountBound,
    attachments: z.enum(ATTACHMENT_FILTERS).default("any"),
    search: searchSchema,
    sort: z.enum(EXPENSE_SORTS).default("spentOn"),
    direction: sortDirectionSchema.default("desc"),
    page: pageNumberSchema,
    pageSize: pageSizeSchema,
  })
  .refine(
    (query) =>
      query.period !== "custom" ||
      (query.from !== undefined &&
        query.to !== undefined &&
        query.from <= query.to),
    { error: "rangeReversed" }
  );

/** The Expenses list as it sits in the address. */
export type ExpenseUrlQuery = z.output<typeof expenseUrlSchema>;

/** The address keys whose values are numbers. */
export const EXPENSE_NUMERIC_PARAMS = [
  "page",
  "pageSize",
  "familyId",
  "classId",
  "amountMin",
  "amountMax",
] as const;

/** The dates a choice covers: a preset seen from `today`, or the range. */
export function resolvePeriod(
  query: ExpenseUrlQuery,
  today: string
): { readonly from: string; readonly to: string } {
  // The schema guarantees both dates for "custom".
  return query.period === "custom"
    ? { from: query.from ?? today, to: query.to ?? today }
    : periodRange(query.period, today);
}

/** The `expenses:exportCsv` input of the list as shown: every page. */
export function toExportInput(
  query: ExpenseUrlQuery,
  today: string
): ExpenseExportInput {
  return {
    ...resolvePeriod(query, today),
    familyId: query.familyId,
    classId: query.classId,
    amountMin: query.amountMin,
    amountMax: query.amountMax,
    attachments: query.attachments,
    search: query.search,
    sort: query.sort,
    direction: query.direction,
  };
}

/** The `expenses:list` input of the list as shown. */
export function toListQuery(
  query: ExpenseUrlQuery,
  today: string
): ExpenseListQuery {
  return {
    ...toExportInput(query, today),
    page: query.page,
    pageSize: query.pageSize,
  };
}

/**
 * The expense form (MASTERPLAN 4.6 side sheet). The amount is typed text,
 * read in the OS regional format into minor units of the app-wide currency
 * (MASTERPLAN 4.7); the class is 0 until one is chosen. Attachments are
 * kept beside the form, not in it.
 */
export function expenseFormSchema(
  currency: string,
  locale: string
): z.ZodType<IExpenseFormOutput, IExpenseFormValues> {
  return z
    .strictObject({
      classId: z.int().refine((id) => id > 0, { error: "chooseClass" }),
      spentOn: z
        .string()
        .refine((value) => value !== "", { error: "required" })
        .pipe(appDateSchema),
      amount: z.string().transform((text, context) => {
        const minor = toMinor(text, currency, locale);
        if (text.trim() === "") {
          context.addIssue({ code: "custom", message: "required" });
        } else if (minor === undefined) {
          context.addIssue({ code: "custom", message: "amountInvalid" });
        } else if (minor === 0) {
          context.addIssue({ code: "custom", message: "amountPositive" });
        }
        return minor ?? 0;
      }),
      receiptNumber: receiptNumberSchema,
      notes: notesSchema,
    })
    .transform(({ amount, ...rest }) => ({ ...rest, amountMinor: amount }));
}

/** What the expense form holds. */
export interface IExpenseFormValues {
  classId: number;
  /** ISO `YYYY-MM-DD`, or `""` before a date is chosen. */
  spentOn: string;
  /** As typed. */
  amount: string;
  receiptNumber?: string | null | undefined;
  notes?: string | null | undefined;
}

/** What the expense form submits, besides its attachments. */
export interface IExpenseFormOutput {
  readonly classId: number;
  readonly spentOn: string;
  readonly amountMinor: number;
  readonly receiptNumber: string | null;
  readonly notes: string | null;
}
