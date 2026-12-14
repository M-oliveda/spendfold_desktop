import { describe, expect, it } from "vitest";

import { MAX_ATTACHMENTS_PER_EXPENSE } from "../attachments.ts";
import { MAX_AMOUNT_MINOR } from "../money.ts";
import {
  attachmentContentSchema,
  attachmentIdSchema,
  attachmentUploadSchema,
  attachmentUploadsSchema,
} from "./attachment.ts";
import { classOptionsSchema } from "./class.ts";
import {
  expenseCreateSchema,
  expenseDetailSchema,
  expenseExportSchema,
  expenseIdSchema,
  expenseListQuerySchema,
  expensePageSchema,
  expenseUpdateSchema,
  notesSchema,
  receiptNumberSchema,
} from "./expense.ts";
import { settingsViewSchema } from "./settings.ts";

import type { z } from "../zod.ts";

function messages(result: z.ZodSafeParseResult<unknown>): string[] {
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.message);
}

const PERIOD = { from: "2026-12-01", to: "2026-12-31" };

const ROW = {
  id: 1,
  spentOn: "2026-12-14",
  amountMinor: 1250,
  classId: 2,
  className: "Groceries",
  familyId: 3,
  familyName: "Food",
  receiptNumber: null,
  notes: "Weekly shop",
  attachmentCount: 0,
  createdAt: "2026-12-14T10:00:00.000Z",
  updatedAt: "2026-12-14T10:00:00.000Z",
};

describe("expenseListQuerySchema", () => {
  it("needs a period and defaults the rest", () => {
    expect(expenseListQuerySchema.parse(PERIOD)).toStrictEqual({
      ...PERIOD,
      attachments: "any",
      sort: "spentOn",
      direction: "desc",
      page: 1,
      pageSize: 25,
    });
    expect(expenseListQuerySchema.safeParse({}).success).toBe(false);
  });

  it("takes every filter", () => {
    const query = {
      ...PERIOD,
      familyId: 1,
      classId: 2,
      amountMin: 0,
      amountMax: MAX_AMOUNT_MINOR,
      attachments: "with",
      search: " 50% ",
      sort: "amount",
      direction: "asc",
      page: 3,
      pageSize: 100,
    } as const;
    expect(expenseListQuerySchema.parse(query)).toStrictEqual({
      ...query,
      search: "50%",
    });
  });

  it.each([
    ["a reversed period", { from: "2026-12-31", to: "2026-12-01" }],
    ["a reversed amount range", { ...PERIOD, amountMin: 10, amountMax: 9 }],
  ])("refuses %s", (_name, query) => {
    expect(messages(expenseListQuerySchema.safeParse(query))).toStrictEqual([
      "rangeReversed",
    ]);
  });

  it("accepts a one-day period and one amount bound", () => {
    expect(
      expenseListQuerySchema.safeParse({
        from: "2026-12-14",
        to: "2026-12-14",
        amountMin: 5,
      }).success
    ).toBe(true);
    expect(
      expenseListQuerySchema.safeParse({ ...PERIOD, amountMax: 5 }).success
    ).toBe(true);
  });

  it.each([
    ["an unknown sort", { sort: "notes" }],
    ["an unknown attachment filter", { attachments: "some" }],
    ["a negative bound", { amountMin: -1 }],
    ["a bound above 10^15", { amountMax: MAX_AMOUNT_MINOR + 1 }],
    ["a date that does not exist", { from: "2026-02-30" }],
    ["an unknown field", { notes: "x" }],
  ])("refuses %s", (_name, patch) => {
    expect(
      expenseListQuerySchema.safeParse({ ...PERIOD, ...patch }).success
    ).toBe(false);
  });
});

describe("expenseExportSchema", () => {
  it("takes the filters without paging", () => {
    expect(expenseExportSchema.parse(PERIOD).sort).toBe("spentOn");
    expect(expenseExportSchema.safeParse({ ...PERIOD, page: 1 }).success).toBe(
      false
    );
    expect(
      messages(
        expenseExportSchema.safeParse({ from: "2026-12-02", to: "2026-12-01" })
      )
    ).toStrictEqual(["rangeReversed"]);
  });
});

describe("receipt numbers and notes", () => {
  it("clean the text and turn empty text into null", () => {
    expect(receiptNumberSchema.parse(undefined)).toBeNull();
    expect(receiptNumberSchema.parse(null)).toBeNull();
    expect(receiptNumberSchema.parse("   ")).toBeNull();
    expect(receiptNumberSchema.parse(" F-001 ")).toBe("F-001");
    expect(notesSchema.parse("Line 1\r\nLine 2\rLine 3\n")).toBe(
      "Line 1\nLine 2\nLine 3"
    );
  });

  it("limit receipt numbers to 64 characters and notes to 1000", () => {
    expect(receiptNumberSchema.parse("é".repeat(64))).toHaveLength(64);
    expect(messages(receiptNumberSchema.safeParse("x".repeat(65)))).toContain(
      "receiptNumberTooLong"
    );
    expect(messages(receiptNumberSchema.safeParse("x".repeat(300)))).toContain(
      "receiptNumberTooLong"
    );
    expect(notesSchema.parse("x".repeat(1000))).toHaveLength(1000);
    expect(notesSchema.parse("x\r\n".repeat(500))).toHaveLength(999);
    expect(messages(notesSchema.safeParse("x".repeat(1001)))).toContain(
      "notesTooLong"
    );
  });
});

describe("expenseCreateSchema", () => {
  const valid = { classId: 1, spentOn: "2026-12-14", amountMinor: 1 };

  it("accepts an expense without attachments", () => {
    expect(expenseCreateSchema.parse(valid)).toStrictEqual({
      ...valid,
      receiptNumber: null,
      notes: null,
      attachments: [],
    });
  });

  it("accepts up to five attachments and cleans their names", () => {
    const file = {
      fileName: "C:\\scans\\bill.pdf",
      content: new Uint8Array(1),
    };
    const parsed = expenseCreateSchema.parse({
      ...valid,
      attachments: Array.from(
        { length: MAX_ATTACHMENTS_PER_EXPENSE },
        () => file
      ),
    });
    expect(parsed.attachments.map((item) => item.fileName)).toStrictEqual(
      Array.from({ length: MAX_ATTACHMENTS_PER_EXPENSE }, () => "bill.pdf")
    );
    expect(
      expenseCreateSchema.safeParse({
        ...valid,
        attachments: Array.from(
          { length: MAX_ATTACHMENTS_PER_EXPENSE + 1 },
          () => file
        ),
      }).success
    ).toBe(false);
  });

  it.each([
    ["a zero amount", { amountMinor: 0 }],
    ["a fractional amount", { amountMinor: 1.5 }],
    ["an amount above 10^15", { amountMinor: MAX_AMOUNT_MINOR + 1 }],
    ["a date before 1900", { spentOn: "1899-12-31" }],
    ["a missing class", { classId: undefined }],
  ])("refuses %s", (_name, patch) => {
    expect(expenseCreateSchema.safeParse({ ...valid, ...patch }).success).toBe(
      false
    );
  });

  it("accepts the largest amount and a future date", () => {
    expect(
      expenseCreateSchema.safeParse({
        ...valid,
        amountMinor: MAX_AMOUNT_MINOR,
        spentOn: "2999-12-31",
      }).success
    ).toBe(true);
  });
});

describe("expenseUpdateSchema", () => {
  it("defaults the attachment changes to none", () => {
    expect(
      expenseUpdateSchema.parse({
        id: 4,
        classId: 1,
        spentOn: "2026-12-14",
        amountMinor: 99,
        notes: "x",
      })
    ).toMatchObject({ id: 4, addAttachments: [], removeAttachmentIds: [] });
  });

  it("takes ids to remove", () => {
    expect(
      expenseUpdateSchema.parse({
        id: 4,
        classId: 1,
        spentOn: "2026-12-14",
        amountMinor: 99,
        removeAttachmentIds: [7, 8],
      }).removeAttachmentIds
    ).toStrictEqual([7, 8]);
  });
});

describe("attachments", () => {
  it("need bytes as a Uint8Array", () => {
    expect(
      attachmentUploadSchema.safeParse({ fileName: "a.png", content: "AAA=" })
        .success
    ).toBe(false);
    expect(attachmentUploadsSchema.parse(undefined)).toStrictEqual([]);
  });

  it("are read by id, with their content", () => {
    expect(attachmentIdSchema.parse({ id: 3 })).toStrictEqual({ id: 3 });
    expect(
      attachmentContentSchema.safeParse({
        id: 3,
        fileName: "a.png",
        mimeType: "image/png",
        sizeBytes: 3,
        createdAt: "2026-12-14T10:00:00.000Z",
        content: new Uint8Array(3),
      }).success
    ).toBe(true);
    expect(
      attachmentContentSchema.safeParse({
        id: 3,
        fileName: "a.gif",
        mimeType: "image/gif",
        sizeBytes: 3,
        createdAt: "2026-12-14T10:00:00.000Z",
        content: new Uint8Array(3),
      }).success
    ).toBe(false);
  });
});

describe("expense outputs", () => {
  it("validate a page with its totals", () => {
    expect(
      expensePageSchema.safeParse({
        rows: [ROW],
        total: 1,
        page: 1,
        pageSize: 25,
        summary: {
          count: 1,
          totalMinor: "1250",
          minMinor: 1250,
          maxMinor: 1250,
        },
      }).success
    ).toBe(true);
    expect(
      expensePageSchema.safeParse({
        rows: [],
        total: 0,
        page: 1,
        pageSize: 25,
        summary: { count: 0, totalMinor: "-1", minMinor: null, maxMinor: null },
      }).success
    ).toBe(false);
  });

  it("validate an expense with its attachments", () => {
    expect(expenseIdSchema.parse({ id: 1 })).toStrictEqual({ id: 1 });
    expect(
      expenseDetailSchema.safeParse({
        ...ROW,
        attachments: [
          {
            id: 1,
            fileName: "bill.pdf",
            mimeType: "application/pdf",
            sizeBytes: 2048,
            createdAt: "2026-12-14T10:00:00.000Z",
          },
        ],
      }).success
    ).toBe(true);
  });
});

describe("settings and class options", () => {
  it("validate the currency and the class picker rows", () => {
    expect(settingsViewSchema.parse({ currency: "JPY" })).toStrictEqual({
      currency: "JPY",
    });
    expect(settingsViewSchema.safeParse({ currency: "XYZ" }).success).toBe(
      false
    );
    expect(
      classOptionsSchema.safeParse([
        { id: 1, name: "Rent", familyId: 2, familyName: "Housing" },
      ]).success
    ).toBe(true);
  });
});
