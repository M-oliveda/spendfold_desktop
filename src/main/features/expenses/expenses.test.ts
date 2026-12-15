import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MAX_AMOUNT_MINOR } from "../../../shared/money.ts";
import {
  expenseCreateSchema,
  expenseExportSchema,
  expenseListQuerySchema,
  expenseUpdateSchema,
} from "../../../shared/schemas/expense.ts";
import { settings } from "../../db/schema.ts";
import { CALL_CONTEXT } from "../../test/catalog.ts";
import {
  createExpensesWorld,
  pdfBytes,
  pngBytes,
} from "../../test/expenses.ts";
import { createSettingsHandlers } from "../settings/handlers.ts";
import { readReportTitle } from "../settings/repository.ts";
import { createExpensesHandlers } from "./handlers.ts";
import { insertExpenses } from "./repository.ts";

import type {
  ExpenseCreateInput,
  ExpenseDetail,
  ExpenseListQuery,
  ExpenseUpdateInput,
} from "../../../shared/schemas/expense.ts";
import type { IExpensesWorld } from "../../test/expenses.ts";

// Integration tests on a real encrypted data folder (MASTERPLAN 7).
let w: IExpensesWorld;

beforeEach(async () => {
  w = await createExpensesWorld();
});

afterEach(async () => {
  await w.world.cleanup();
});

const DECEMBER = { from: "2026-12-01", to: "2026-12-31" } as const;

function create(input: Partial<ExpenseCreateInput> = {}): ExpenseDetail {
  return w.expenses.create(
    expenseCreateSchema.parse({
      classId: w.ids.rent,
      spentOn: "2026-12-05",
      amountMinor: 1000,
      ...input,
    })
  );
}

function list(
  query: Partial<ExpenseListQuery> = {}
): ReturnType<IExpensesWorld["expenses"]["list"]> {
  return w.expenses.list(
    expenseListQuerySchema.parse({ ...DECEMBER, ...query })
  );
}

function ids(query: Partial<ExpenseListQuery> = {}): number[] {
  return list(query).rows.map((row) => row.id);
}

const code = (value: string): Error =>
  expect.objectContaining({ code: value }) as Error;

/** An update of `row` with only the editable fields, changed by `patch`. */
function edit(
  row: ExpenseDetail,
  patch: Partial<ExpenseUpdateInput> = {}
): ReturnType<IExpensesWorld["expenses"]["update"]> {
  return w.expenses.update(
    expenseUpdateSchema.parse({
      id: row.id,
      classId: row.classId,
      spentOn: row.spentOn,
      amountMinor: row.amountMinor,
      receiptNumber: row.receiptNumber,
      notes: row.notes,
      ...patch,
    })
  );
}

describe("creating expenses", () => {
  it("creates an expense with its class, family, author and audit event", () => {
    const row = create({ receiptNumber: " F-1 ", notes: "Rent\r\nDecember" });
    expect(row).toStrictEqual({
      id: row.id,
      spentOn: "2026-12-05",
      amountMinor: 1000,
      classId: w.ids.rent,
      className: "Rent",
      familyId: w.ids.housing,
      familyName: "Housing",
      receiptNumber: "F-1",
      notes: "Rent\nDecember",
      attachmentCount: 0,
      createdAt: "2026-12-14T10:00:00.000Z",
      updatedAt: "2026-12-14T10:00:00.000Z",
      attachments: [],
    });
    expect(w.audit().at(-1)).toStrictEqual({
      action: "CREATE",
      entity: "expense",
      entityId: row.id,
    });
    expect(w.expenses.get({ id: row.id })).toStrictEqual(row);
  });

  it("saves the attachments with the expense, in one transaction", () => {
    const row = create({
      attachments: [
        { fileName: "C:\\scans\\bill.png", content: pngBytes(1) },
        { fileName: "bill.pdf", content: pdfBytes(1) },
      ],
    });
    expect(row.attachmentCount).toBe(2);
    expect(
      row.attachments.map(({ fileName, mimeType, sizeBytes }) => ({
        fileName,
        mimeType,
        sizeBytes,
      }))
    ).toStrictEqual([
      { fileName: "bill.png", mimeType: "image/png", sizeBytes: 64 },
      {
        fileName: "bill.pdf",
        mimeType: "application/pdf",
        sizeBytes: pdfBytes(1).length,
      },
    ]);
  });

  it("writes nothing when an attachment is refused", () => {
    const before = w.audit().length;
    expect(() =>
      create({
        attachments: [
          { fileName: "a.png", content: pngBytes(1) },
          { fileName: "a.gif", content: new TextEncoder().encode("GIF89a") },
        ],
      })
    ).toThrow(code("SPF-4002"));
    expect(list().total).toBe(0);
    expect(w.audit()).toHaveLength(before);
  });

  it("refuses the same file twice", () => {
    expect(() =>
      create({
        attachments: [
          { fileName: "a.png", content: pngBytes(1) },
          { fileName: "copy.png", content: pngBytes(1) },
        ],
      })
    ).toThrow(code("SPF-4005"));
  });

  it("refuses a class that is gone", () => {
    expect(() => create({ classId: 999 })).toThrow(code("SPF-2008"));
    expect(list().total).toBe(0);
  });

  it("refuses while locked", () => {
    w.world.session.lock("manual");
    expect(() => create()).toThrow(code("SPF-3001"));
  });
});

describe("changing and deleting expenses", () => {
  it("replaces the values, keeps the author and audits the change", () => {
    const row = create({ receiptNumber: "F-1" });
    w.world.clock.advance(60_000);
    const changed = w.expenses.update(
      expenseUpdateSchema.parse({
        id: row.id,
        classId: w.ids.food,
        spentOn: "2026-12-06",
        amountMinor: 2500,
        notes: "Moved",
      })
    );
    expect(changed).toMatchObject({
      classId: w.ids.food,
      familyName: "Groceries",
      spentOn: "2026-12-06",
      amountMinor: 2500,
      receiptNumber: null,
      notes: "Moved",
      createdAt: "2026-12-14T10:00:00.000Z",
      updatedAt: "2026-12-14T10:01:00.000Z",
    });
    expect(w.audit().at(-1)).toStrictEqual({
      action: "UPDATE",
      entity: "expense",
      entityId: row.id,
    });
  });

  it("adds and removes attachments in the same save", () => {
    const row = create({
      attachments: [
        { fileName: "a.png", content: pngBytes(1) },
        { fileName: "b.png", content: pngBytes(2) },
      ],
    });
    const [first] = row.attachments;
    const changed = edit(row, {
      removeAttachmentIds: [first?.id ?? 0],
      addAttachments: [{ fileName: "c.pdf", content: pdfBytes(3) }],
    });
    expect(changed.attachments.map((file) => file.fileName)).toStrictEqual([
      "b.png",
      "c.pdf",
    ]);
  });

  it("allows replacing a file by the same file in one save", () => {
    const row = create({
      attachments: [{ fileName: "a.png", content: pngBytes(1) }],
    });
    const changed = edit(row, {
      removeAttachmentIds: row.attachments.map((file) => file.id),
      addAttachments: [{ fileName: "again.png", content: pngBytes(1) }],
    });
    expect(changed.attachments.map((file) => file.fileName)).toStrictEqual([
      "again.png",
    ]);
  });

  it("keeps at most five attachments (MASTERPLAN 2.4)", () => {
    const row = create({
      attachments: [1, 2, 3, 4].map((seed) => ({
        fileName: `${String(seed)}.png`,
        content: pngBytes(seed),
      })),
    });
    const update = (seeds: readonly number[]): ExpenseDetail =>
      edit(row, {
        addAttachments: seeds.map((seed) => ({
          fileName: `${String(seed)}.png`,
          content: pngBytes(seed),
        })),
      });
    expect(update([5]).attachmentCount).toBe(5);
    expect(() => update([6])).toThrow(code("SPF-4004"));
    expect(w.expenses.get({ id: row.id }).attachmentCount).toBe(5);
  });

  it("refuses a file the expense already has", () => {
    const row = create({
      attachments: [{ fileName: "a.png", content: pngBytes(1) }],
    });
    expect(() =>
      edit(row, {
        addAttachments: [{ fileName: "b.png", content: pngBytes(1) }],
      })
    ).toThrow(code("SPF-4005"));
  });

  it("refuses to remove an attachment of another expense", () => {
    const one = create({
      attachments: [{ fileName: "a.png", content: pngBytes(1) }],
    });
    const two = create();
    expect(() =>
      edit(two, { removeAttachmentIds: one.attachments.map((file) => file.id) })
    ).toThrow(code("SPF-2008"));
    expect(w.expenses.get({ id: one.id }).attachmentCount).toBe(1);
  });

  it("refuses an expense or a class that is gone", () => {
    const row = create();
    expect(() => edit(row, { id: 999 })).toThrow(code("SPF-2008"));
    expect(() => edit(row, { classId: 999 })).toThrow(code("SPF-2008"));
  });

  it("deletes an expense with its attachments and audits it", () => {
    const row = create({
      attachments: [{ fileName: "a.png", content: pngBytes(1) }],
    });
    expect(w.expenses.delete({ id: row.id })).toBeNull();
    expect(list().total).toBe(0);
    expect(() =>
      w.attachments.get({ id: row.attachments[0]?.id ?? 0 })
    ).toThrow(code("SPF-2008"));
    expect(w.audit().at(-1)).toStrictEqual({
      action: "DELETE",
      entity: "expense",
      entityId: row.id,
    });
    expect(() => w.expenses.delete({ id: row.id })).toThrow(code("SPF-2008"));
  });

  it("makes a class in use: it cannot be deleted while it has expenses", () => {
    create({ classId: w.ids.power });
    expect(() => w.classes.delete({ id: w.ids.power })).toThrow(
      code("SPF-2007")
    );
  });
});

describe("listing expenses", () => {
  function seedList(): Record<string, number> {
    return {
      early: create({ spentOn: "2026-12-01", amountMinor: 500 }).id,
      late: create({
        spentOn: "2026-12-31",
        amountMinor: 9000,
        classId: w.ids.food,
        receiptNumber: "T-50%",
      }).id,
      middle: create({
        spentOn: "2026-12-15",
        amountMinor: 2000,
        classId: w.ids.power,
        notes: "Winter bill",
        attachments: [{ fileName: "a.png", content: pngBytes(1) }],
      }).id,
      november: create({ spentOn: "2026-11-30", amountMinor: 1 }).id,
      january: create({ spentOn: "2027-01-01", amountMinor: 1 }).id,
    };
  }

  it("lists the period, newest first, with totals of every match", () => {
    const e = seedList();
    const page = list();
    expect(page.rows.map((row) => row.id)).toStrictEqual([
      e.late,
      e.middle,
      e.early,
    ]);
    expect(page.total).toBe(3);
    expect(page.summary).toStrictEqual({
      count: 3,
      totalMinor: "11500",
      minMinor: 500,
      maxMinor: 9000,
    });
  });

  it("filters by family, class, amount, attachments and text", () => {
    const e = seedList();
    expect(ids({ familyId: w.ids.housing })).toStrictEqual([e.middle, e.early]);
    expect(ids({ classId: w.ids.food })).toStrictEqual([e.late]);
    expect(ids({ amountMin: 2000 })).toStrictEqual([e.late, e.middle]);
    expect(ids({ amountMax: 2000 })).toStrictEqual([e.middle, e.early]);
    expect(ids({ amountMin: 2000, amountMax: 2000 })).toStrictEqual([e.middle]);
    expect(ids({ attachments: "with" })).toStrictEqual([e.middle]);
    expect(ids({ attachments: "without" })).toStrictEqual([e.late, e.early]);
    expect(ids({ search: "winter" })).toStrictEqual([e.middle]);
    expect(ids({ search: "50%" })).toStrictEqual([e.late]);
    expect(ids({ search: "%" })).toStrictEqual([e.late]);
    expect(list({ search: "nothing" }).summary).toStrictEqual({
      count: 0,
      totalMinor: "0",
      minMinor: null,
      maxMinor: null,
    });
  });

  it.each([
    ["spentOn", "asc", ["early", "middle", "late"]],
    ["amount", "desc", ["late", "middle", "early"]],
    ["family", "asc", ["late", "early", "middle"]],
    ["class", "asc", ["late", "middle", "early"]],
    ["receiptNumber", "desc", ["late", "middle", "early"]],
  ] as const)("sorts by %s %s", (sort, direction, order) => {
    const e = seedList();
    expect(ids({ sort, direction })).toStrictEqual(
      order.map((name) => e[name])
    );
  });

  it("pages in SQL", () => {
    for (let day = 1; day <= 30; day += 1) {
      create({ spentOn: `2026-12-${String(day).padStart(2, "0")}` });
    }
    const second = list({ page: 2, pageSize: 25 });
    expect(second.rows).toHaveLength(5);
    expect(second.rows.at(-1)?.spentOn).toBe("2026-12-01");
    expect(second.total).toBe(30);
    expect(second.summary.count).toBe(30);
  });

  it("adds totals exactly beyond 2^53 and SQLite's 64-bit integers", () => {
    const actor = w.world.session.user()?.id ?? 0;
    const rows = 10_000;
    w.world.session.db().transaction((tx) => {
      insertExpenses(
        tx,
        Array.from({ length: rows }, () => ({
          classId: w.ids.rent,
          spentOn: "2026-12-10",
          amountMinor: MAX_AMOUNT_MINOR,
          receiptNumber: null,
          notes: null,
          createdBy: actor,
          createdAt: "2026-12-14T10:00:00.000Z",
        }))
      );
    });
    create({ amountMinor: 1 });
    expect(list().summary).toStrictEqual({
      count: rows + 1,
      totalMinor: `${String(rows)}${"0".repeat(14)}1`,
      minMinor: 1,
      maxMinor: MAX_AMOUNT_MINOR,
    });
  });
});

describe("handlers", () => {
  it("serve every expenses channel and export the filtered list as CSV", async () => {
    const handlers = createExpensesHandlers(w.expenses, w.exporter);
    const created = await handlers["expenses:create"](
      expenseCreateSchema.parse({
        classId: w.ids.food,
        spentOn: "2026-12-14",
        amountMinor: 123_456,
        receiptNumber: "=SUM(A1)",
        notes: "Weekly",
        attachments: [{ fileName: "a.pdf", content: pdfBytes() }],
      }),
      CALL_CONTEXT
    );
    expect(
      await handlers["expenses:get"]({ id: created.id }, CALL_CONTEXT)
    ).toStrictEqual(created);
    expect(
      (
        await handlers["expenses:update"](
          expenseUpdateSchema.parse({
            id: created.id,
            classId: created.classId,
            spentOn: created.spentOn,
            amountMinor: 123_400,
            receiptNumber: created.receiptNumber,
            notes: created.notes,
          }),
          CALL_CONTEXT
        )
      ).amountMinor
    ).toBe(123_400);
    expect(
      (
        await handlers["expenses:list"](
          expenseListQuerySchema.parse(DECEMBER),
          CALL_CONTEXT
        )
      ).total
    ).toBe(1);

    await expect(
      handlers["expenses:exportCsv"](
        expenseExportSchema.parse(DECEMBER),
        CALL_CONTEXT
      )
    ).resolves.toStrictEqual({ saved: true });
    expect(w.saved.at(-1)).toStrictEqual({
      defaultName: "Spendfold-expenses-2026-12-14.csv",
      header: [
        "app:csv.columns.date",
        "app:csv.columns.family",
        "app:csv.columns.class",
        "app:csv.columns.amount",
        "app:csv.columns.currency",
        "app:csv.columns.receiptNumber",
        "app:csv.columns.notes",
        "app:csv.columns.attachments",
      ],
      rows: [
        [
          "2026-12-14",
          "Groceries",
          "Food",
          "1234.00",
          "USD",
          "=SUM(A1)",
          "Weekly",
          1,
        ],
      ],
    });

    expect(
      await handlers["expenses:delete"]({ id: created.id }, CALL_CONTEXT)
    ).toBeNull();
  });
});

describe("settings", () => {
  it("reads the currency, and fails loudly without the settings row", () => {
    expect(w.settings.get()).toStrictEqual({ currency: "USD" });
    expect(
      createSettingsHandlers(w.settings)["settings:get"](
        undefined,
        CALL_CONTEXT
      )
    ).toStrictEqual({ currency: "USD" });
    expect(readReportTitle(w.world.session.db())).toBe("Spendfold");
    w.world.session.db().delete(settings).run();
    expect(() => w.settings.get()).toThrow("The settings row is missing");
    expect(() => readReportTitle(w.world.session.db())).toThrow(
      "The settings row is missing"
    );
  });
});
