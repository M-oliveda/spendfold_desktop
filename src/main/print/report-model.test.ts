import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  expenseCreateSchema,
  expenseListQuerySchema,
} from "../../shared/schemas/expense.ts";
import {
  MAX_PRINT_ROWS,
  printExpensesSchema,
  printReportSchema,
} from "../../shared/schemas/print.ts";
import { createDataHandlers } from "../app/compose-handlers.ts";
import { insertExpenses } from "../features/expenses/repository.ts";
import { createReportsService } from "../features/reports/service.ts";
import { CALL_CONTEXT } from "../test/catalog.ts";
import { createExpensesWorld } from "../test/expenses.ts";
import { createPrintHandlers } from "./handlers.ts";
import { createPrintModels } from "./report-model.ts";

import type {
  PrintExpensesInput,
  PrintReportInput,
} from "../../shared/schemas/print.ts";
import type { IReportsService } from "../features/reports/service.ts";
import type { IExpensesWorld } from "../test/expenses.ts";
import type { IPrintJobs } from "./print-job.ts";
import type { IPrintModels } from "./report-model.ts";

// Integration tests on a real encrypted data folder (MASTERPLAN 7).
let w: IExpensesWorld;
let models: IPrintModels;

/** Shows the key and its values, so tests see what was translated. */
function translate(
  key: string,
  values?: Readonly<Record<string, string | number>>
): string {
  return values === undefined ? key : `${key} ${JSON.stringify(values)}`;
}

function modelsWith(reports: IReportsService): IPrintModels {
  return createPrintModels({
    session: w.world.session,
    reports,
    clock: w.world.clock,
    translate,
    language: () => "en",
    regionalLocale: () => "en-US",
  });
}

beforeEach(async () => {
  w = await createExpensesWorld();
  models = modelsWith(createReportsService({ session: w.world.session }));
});

afterEach(async () => {
  await w.world.cleanup();
});

function add(
  classId: number,
  spentOn: string,
  amountMinor: number,
  extra: { receiptNumber?: string; notes?: string } = {}
): number {
  return w.expenses.create(
    expenseCreateSchema.parse({ classId, spentOn, amountMinor, ...extra })
  ).id;
}

const DECEMBER = { from: "2026-12-01", to: "2026-12-31" } as const;

function expensesModel(
  input: Partial<PrintExpensesInput> = {}
): ReturnType<IPrintModels["expenses"]> {
  return models.expenses(
    printExpensesSchema.parse({
      ...DECEMBER,
      action: "pdf",
      orientation: "landscape",
      ...input,
    })
  );
}

function reportModel(
  input: Partial<PrintReportInput> = {}
): ReturnType<IPrintModels["report"]> {
  return models.report(
    printReportSchema.parse({
      ...DECEMBER,
      action: "print",
      orientation: "portrait",
      ...input,
    })
  );
}

const code = (value: string): Error =>
  expect.objectContaining({ code: value }) as Error;

describe("expenses printout", () => {
  it("lists the expenses with their totals, formatted for the region", () => {
    add(w.ids.rent, "2026-12-05", 123_456, {
      receiptNumber: "R-1",
      notes: "December",
    });
    add(w.ids.food, "2026-12-07", 900);
    const { model, pdfName } = expensesModel();
    expect(pdfName).toBe("Spendfold-expenses-2026-12-01-2026-12-31.pdf");
    expect(model).toMatchObject({
      language: "en",
      paper: "Letter",
      orientation: "landscape",
      title: "Spendfold",
      heading: "app:print.heading.expenses",
      caption: "app:expenses.caption",
      note: null,
      empty: "app:print.empty",
    });
    expect(model.details).toStrictEqual([
      'app:print.period {"from":"Dec 1, 2026","to":"Dec 31, 2026"}',
      expect.stringMatching(/^app:print\.generated .*Dec 14, 2026/u),
    ]);
    expect(model.columns.map((column) => column.align)).toStrictEqual([
      "start",
      "start",
      "start",
      "start",
      "start",
      "end",
    ]);
    expect(model.columns.map((column) => column.wrap)).toStrictEqual([
      "none",
      "words",
      "words",
      "words",
      "anywhere",
      "none",
    ]);
    expect(model.rows).toStrictEqual([
      ["12/7/26", "Groceries", "Food", "", "", "$9.00"],
      ["12/5/26", "Housing", "Rent", "R-1", "December", "$1,234.56"],
    ]);
    expect(model.summary).toStrictEqual([
      { label: "app:expenses.summary.count", value: "2" },
      { label: "app:expenses.summary.total", value: "$1,243.56" },
      { label: "app:expenses.summary.average", value: "$621.78" },
      { label: "app:expenses.summary.min", value: "$9.00" },
      { label: "app:expenses.summary.max", value: "$1,234.56" },
    ]);
  });

  it("leaves the hidden expenses out of the rows and totals", () => {
    const hidden = add(w.ids.rent, "2026-12-05", 5_000);
    add(w.ids.food, "2026-12-07", 900);
    const { model } = expensesModel({ hiddenIds: [hidden, 999] });
    expect(model.rows).toHaveLength(1);
    expect(model.summary[1]?.value).toBe("$9.00");
    expect(model.note).toBe('app:print.hidden {"count":1,"formatted":"1"}');
  });

  it("shows an empty printout with dashes", () => {
    const { model } = expensesModel();
    expect(model.rows).toStrictEqual([]);
    expect(model.summary.slice(2).map((item) => item.value)).toStrictEqual([
      "—",
      "—",
      "—",
    ]);
  });

  it("describes every filter", () => {
    add(w.ids.rent, "2026-12-05", 5_000);
    const { model } = expensesModel({
      familyId: w.ids.housing,
      classId: w.ids.rent,
      amountMin: 100,
      amountMax: 900_000,
      attachments: "without",
      search: "x",
    });
    expect(model.details.slice(1, -1)).toStrictEqual([
      'app:print.filters.family {"name":"Housing"}',
      'app:print.filters.class {"name":"Rent"}',
      'app:print.filters.amountMin {"amount":"$1.00"}',
      'app:print.filters.amountMax {"amount":"$9,000.00"}',
      "app:print.filters.attachments.without",
      'app:print.filters.search {"text":"x"}',
    ]);
  });

  it("names nothing for a family or class that is gone", () => {
    const { model } = expensesModel({ familyId: 999, classId: 998 });
    expect(model.details).toHaveLength(2);
  });

  it("refuses more than 5,000 rows", () => {
    const createdBy = w.world.session.user()?.id ?? 0;
    w.world.session.db().transaction((tx) => {
      insertExpenses(
        tx,
        Array.from({ length: MAX_PRINT_ROWS + 1 }, () => ({
          classId: w.ids.food,
          spentOn: "2026-12-10",
          amountMinor: 1,
          receiptNumber: null,
          notes: null,
          createdBy,
          createdAt: "2026-12-10T00:00:00.000Z",
        }))
      );
    });
    expect(() => expensesModel()).toThrow(code("SPF-2009"));
    // Hiding one brings it back under the limit.
    const [first] = w.expenses.list(
      expenseListQuerySchema.parse(DECEMBER)
    ).rows;
    expect(
      expensesModel({ hiddenIds: [first?.id ?? 0] }).model.rows
    ).toHaveLength(MAX_PRINT_ROWS);
  });
});

describe("report printout", () => {
  beforeEach(() => {
    add(w.ids.rent, "2026-12-05", 30_000);
    add(w.ids.food, "2026-12-07", 10_000);
  });

  it("lists the groups with counts, totals and shares", () => {
    const { model, pdfName } = reportModel({ groupBy: "class" });
    expect(pdfName).toBe("Spendfold-report-class-2026-12-01-2026-12-31.pdf");
    expect(model.heading).toBe("app:print.heading.class");
    expect(model.columns.map((column) => column.label)).toStrictEqual([
      "app:csv.columns.class",
      "app:csv.columns.family",
      "app:csv.columns.count",
      "app:csv.columns.amount",
      "app:csv.columns.share",
    ]);
    expect(model.columns.map((column) => column.wrap)).toStrictEqual([
      "words",
      "words",
      "none",
      "none",
      "none",
    ]);
    expect(model.rows).toStrictEqual([
      ["Rent", "Housing", "1", "$300.00", "75.0%"],
      ["Food", "Groceries", "1", "$100.00", "25.0%"],
    ]);
    expect(model.note).toBeNull();
  });

  it("words a share too small to show", () => {
    add(w.ids.rent, "2026-12-06", 9_000_000_000_000);
    expect(reportModel({ groupBy: "class" }).model.rows[1]).toStrictEqual([
      "Food",
      "Groceries",
      "1",
      "$100.00",
      'app:share.hidden {"percent":"0.1%"}',
    ]);
  });

  it("names months in full and keeps to a family", () => {
    const { model } = reportModel({
      groupBy: "month",
      familyId: w.ids.housing,
    });
    expect(model.rows).toStrictEqual([
      ["December 2026", "1", "$300.00", "100.0%"],
    ]);
    expect(model.details[1]).toBe(
      'app:print.filters.family {"name":"Housing"}'
    );
    expect(reportModel().model.rows.map((row) => row[0])).toStrictEqual([
      "Housing",
      "Groceries",
    ]);
  });

  it("refuses a report with more than 5,000 groups", () => {
    const huge = modelsWith({
      get: () => ({
        groupBy: "family",
        rows: Array.from({ length: MAX_PRINT_ROWS + 1 }, (_row, index) => ({
          key: String(index),
          label: "x",
          familyName: null,
          count: 1,
          totalMinor: "1",
          minMinor: 1,
          maxMinor: 1,
          shareBasisPoints: 0,
        })),
        summary: { count: 0, totalMinor: "0", minMinor: null, maxMinor: null },
      }),
      csvFile: vi.fn(),
    });
    expect(() =>
      huge.report(
        printReportSchema.parse({
          ...DECEMBER,
          action: "print",
          orientation: "portrait",
        })
      )
    ).toThrow(code("SPF-2009"));
  });
});

describe("print handlers", () => {
  it("runs printouts and answers the print window", async () => {
    const jobs: IPrintJobs = {
      run: vi.fn(() => Promise.resolve({ done: true })),
      frame: vi.fn(),
      model: vi.fn(() => expensesModel().model),
      rendered: vi.fn(() => null),
      cancel: vi.fn(),
    };
    const handlers = createPrintHandlers(models, jobs);
    await handlers["print:expenses"](
      printExpensesSchema.parse({
        ...DECEMBER,
        action: "pdf",
        orientation: "portrait",
      }),
      CALL_CONTEXT
    );
    await handlers["print:report"](
      printReportSchema.parse({
        ...DECEMBER,
        action: "print",
        orientation: "portrait",
      }),
      CALL_CONTEXT
    );
    expect(jobs.run).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        pdfName: "Spendfold-expenses-2026-12-01-2026-12-31.pdf",
      }),
      "pdf"
    );
    expect(jobs.run).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        pdfName: "Spendfold-report-family-2026-12-01-2026-12-31.pdf",
      }),
      "print"
    );
    expect(
      handlers["printout:getModel"](undefined, CALL_CONTEXT)
    ).toMatchObject({ title: "Spendfold" });
    expect(handlers["printout:rendered"](undefined, CALL_CONTEXT)).toBeNull();
  });

  it("composes every data handler from main's shared parts", () => {
    const handlers = createDataHandlers({
      session: w.world.session,
      clock: w.world.clock,
      exporter: w.exporter,
      choosePath: () => Promise.resolve(undefined),
      printJobs: {
        run: vi.fn(),
        frame: vi.fn(),
        model: vi.fn(),
        rendered: vi.fn(),
        cancel: vi.fn(),
      },
      translate,
      language: () => "en",
      regionalLocale: () => "en-US",
      settings: {
        preferences: { get: vi.fn(), update: vi.fn() },
        updatesInThisBuild: false,
        dataFolder: "/data",
        onAutoLockChanged: vi.fn(),
        openDataFolder: vi.fn(),
      },
    });
    expect(Object.keys(handlers)).toEqual(
      expect.arrayContaining([
        "families:list",
        "expenses:list",
        "settings:get",
        "dashboard:get",
        "reports:get",
        "print:report",
        "printout:rendered",
      ])
    );
  });
});
