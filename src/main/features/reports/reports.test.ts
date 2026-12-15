import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MAX_AMOUNT_MINOR } from "../../../shared/money.ts";
import { expenseCreateSchema } from "../../../shared/schemas/expense.ts";
import {
  MAX_REPORT_MONTHS,
  monthsSpanned,
  reportQuerySchema,
} from "../../../shared/schemas/report.ts";
import { CALL_CONTEXT } from "../../test/catalog.ts";
import { createExpensesWorld } from "../../test/expenses.ts";
import { createReportsHandlers } from "./handlers.ts";
import { byTotalDesc, createReportsService, fillMonths } from "./service.ts";

import type { ReportQuery } from "../../../shared/schemas/report.ts";
import type { IExpensesWorld } from "../../test/expenses.ts";
import type { IReportsService } from "./service.ts";

// Integration tests on a real encrypted data folder (MASTERPLAN 7).
let w: IExpensesWorld;
let reports: IReportsService;

beforeEach(async () => {
  w = await createExpensesWorld();
  reports = createReportsService({ session: w.world.session });
});

afterEach(async () => {
  await w.world.cleanup();
});

function add(classId: number, spentOn: string, amountMinor: number): void {
  w.expenses.create(
    expenseCreateSchema.parse({ classId, spentOn, amountMinor })
  );
}

function report(
  query: Partial<ReportQuery> = {}
): ReturnType<IReportsService["get"]> {
  return reports.get(
    reportQuerySchema.parse({ from: "2026-01-01", to: "2026-12-31", ...query })
  );
}

describe("reports", () => {
  beforeEach(() => {
    add(w.ids.rent, "2026-11-01", 50_000);
    add(w.ids.power, "2026-11-15", 2_500);
    add(w.ids.power, "2026-12-02", 7_500);
    add(w.ids.food, "2026-12-03", 40_000);
    // Outside the year: never counted.
    add(w.ids.food, "2025-12-31", 99_999);
  });

  it("groups by family, largest first, with shares and totals", () => {
    const result = report();
    expect(result.groupBy).toBe("family");
    expect(result.rows).toStrictEqual([
      {
        key: String(w.ids.housing),
        label: "Housing",
        familyName: null,
        count: 3,
        totalMinor: "60000",
        minMinor: 2_500,
        maxMinor: 50_000,
        shareBasisPoints: 6000,
      },
      {
        key: String(w.ids.groceries),
        label: "Groceries",
        familyName: null,
        count: 1,
        totalMinor: "40000",
        minMinor: 40_000,
        maxMinor: 40_000,
        shareBasisPoints: 4000,
      },
    ]);
    expect(result.summary).toStrictEqual({
      count: 4,
      totalMinor: "100000",
      minMinor: 2_500,
      maxMinor: 50_000,
    });
  });

  it("groups by class with each class's family", () => {
    expect(
      report({ groupBy: "class" }).rows.map((row) => [
        row.label,
        row.familyName,
        row.totalMinor,
      ])
    ).toStrictEqual([
      ["Rent", "Housing", "50000"],
      ["Food", "Groceries", "40000"],
      ["Power", "Housing", "10000"],
    ]);
  });

  it("groups by month, every month in order, empty ones included", () => {
    const rows = report({ groupBy: "month", from: "2026-10-15" }).rows;
    expect(rows.map((row) => [row.key, row.count, row.totalMinor])).toEqual([
      ["2026-10", 0, "0"],
      ["2026-11", 2, "52500"],
      ["2026-12", 2, "47500"],
    ]);
    expect(rows[0]).toMatchObject({
      minMinor: null,
      maxMinor: null,
      shareBasisPoints: 0,
    });
  });

  it("keeps to one family", () => {
    const result = report({ groupBy: "class", familyId: w.ids.groceries });
    expect(result.rows.map((row) => row.label)).toStrictEqual(["Food"]);
    expect(result.summary.totalMinor).toBe("40000");
  });

  it("is empty for a period without expenses", () => {
    const result = report({ from: "2020-01-01", to: "2020-12-31" });
    expect(result.rows).toStrictEqual([]);
    expect(result.summary).toStrictEqual({
      count: 0,
      totalMinor: "0",
      minMinor: null,
      maxMinor: null,
    });
  });

  it("adds totals past 2^53 exactly", () => {
    add(w.ids.food, "2026-06-01", MAX_AMOUNT_MINOR);
    add(w.ids.food, "2026-06-02", MAX_AMOUNT_MINOR);
    add(w.ids.food, "2026-06-03", MAX_AMOUNT_MINOR);
    const [groceries] = report().rows;
    expect(groceries?.totalMinor).toBe("3000000000040000");
  });

  it("exports the report as CSV through the handler", async () => {
    const handlers = createReportsHandlers(reports, w.exporter);
    await handlers["reports:exportCsv"](
      reportQuerySchema.parse({
        from: "2026-01-01",
        to: "2026-12-31",
        groupBy: "class",
      }),
      CALL_CONTEXT
    );
    expect(w.saved).toStrictEqual([
      {
        defaultName: "Spendfold-report-class-2026-01-01-2026-12-31.csv",
        header: [
          "app:csv.columns.class",
          "app:csv.columns.family",
          "app:csv.columns.count",
          "app:csv.columns.amount",
          "app:csv.columns.currency",
          "app:csv.columns.share",
        ],
        rows: [
          ["Rent", "Housing", 1, "500.00", "USD", "50.00"],
          ["Food", "Groceries", 1, "400.00", "USD", "40.00"],
          ["Power", "Housing", 2, "100.00", "USD", "10.00"],
        ],
      },
    ]);
    expect(
      handlers["reports:get"](
        reportQuerySchema.parse({ from: "2026-12-01", to: "2026-12-31" }),
        CALL_CONTEXT
      )
    ).toMatchObject({ summary: { count: 2 } });
  });

  it("writes months and families in the CSV's first column", () => {
    const byMonth = reports.csvFile(
      reportQuerySchema.parse({
        from: "2026-12-01",
        to: "2026-12-31",
        groupBy: "month",
      })
    );
    expect(byMonth.header[0]).toBe("app:csv.columns.month");
    expect(byMonth.rows).toStrictEqual([
      ["2026-12", 2, "475.00", "USD", "100.00"],
    ]);
    const byFamily = reports.csvFile(
      reportQuerySchema.parse({ from: "2026-12-01", to: "2026-12-31" })
    );
    expect(byFamily.header[0]).toBe("app:csv.columns.family");
  });
});

describe("byTotalDesc", () => {
  const group = (key: string, label: string, totalMinor: string) => ({
    key,
    label,
    familyName: null,
    count: 1,
    totalMinor,
    minMinor: 1,
    maxMinor: 1,
  });

  it("orders by total, then name, then key", () => {
    const sorted = [
      group("3", "B", "10"),
      group("2", "A", "10"),
      group("1", "A", "10"),
      group("4", "Z", "20"),
    ].toSorted(byTotalDesc);
    expect(sorted.map((item) => item.key)).toStrictEqual(["4", "1", "2", "3"]);
  });

  it("compares both ways", () => {
    expect(byTotalDesc(group("1", "A", "5"), group("2", "B", "5"))).toBe(-1);
    expect(byTotalDesc(group("2", "B", "5"), group("1", "A", "5"))).toBe(1);
    expect(byTotalDesc(group("1", "A", "5"), group("2", "A", "5"))).toBe(-1);
    expect(byTotalDesc(group("2", "A", "5"), group("1", "A", "5"))).toBe(1);
    expect(byTotalDesc(group("1", "A", "5"), group("2", "A", "9"))).toBe(1);
    expect(byTotalDesc(group("1", "A", "9"), group("2", "A", "5"))).toBe(-1);
  });

  it("fills the months a range touches", () => {
    expect(
      fillMonths([], "2026-11-30", "2027-01-01").map((month) => month.key)
    ).toStrictEqual(["2026-11", "2026-12", "2027-01"]);
  });
});

describe("report queries", () => {
  it("counts the months a range touches", () => {
    expect(monthsSpanned("2026-01-31", "2026-02-01")).toBe(2);
    expect(monthsSpanned("2017-01-01", "2026-12-31")).toBe(MAX_REPORT_MONTHS);
  });

  it("refuses reversed ranges and reports by month over 120 months", () => {
    const issues = (query: object): string[] => {
      const result = reportQuerySchema.safeParse(query);
      return result.success
        ? []
        : result.error.issues.map((issue) => issue.message);
    };
    expect(issues({ from: "2026-02-01", to: "2026-01-01" })).toStrictEqual([
      "rangeReversed",
    ]);
    expect(
      issues({ from: "2016-12-01", to: "2026-12-31", groupBy: "month" })
    ).toStrictEqual(["reportTooManyMonths"]);
    expect(
      issues({ from: "2016-12-01", to: "2026-12-31", groupBy: "family" })
    ).toStrictEqual([]);
  });
});
