import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { dashboardQuerySchema } from "../../../shared/schemas/dashboard.ts";
import { expenseCreateSchema } from "../../../shared/schemas/expense.ts";
import { CALL_CONTEXT } from "../../test/catalog.ts";
import { createExpensesWorld } from "../../test/expenses.ts";
import { createDashboardHandlers } from "./handlers.ts";
import { createDashboardService, previousToDateRange } from "./service.ts";

import type { IExpensesWorld } from "../../test/expenses.ts";
import type { IDashboardService } from "./service.ts";

// Integration tests on a real encrypted data folder (MASTERPLAN 7).
let w: IExpensesWorld;
let dashboard: IDashboardService;

beforeEach(async () => {
  w = await createExpensesWorld();
  dashboard = createDashboardService({ session: w.world.session });
});

afterEach(async () => {
  await w.world.cleanup();
});

function add(classId: number, spentOn: string, amountMinor: number): number {
  return w.expenses.create(
    expenseCreateSchema.parse({ classId, spentOn, amountMinor })
  ).id;
}

const get = (today: string): ReturnType<IDashboardService["get"]> =>
  dashboard.get(dashboardQuerySchema.parse({ today }));

describe("previousToDateRange", () => {
  it.each([
    ["2026-12-15", "2026-11-01", "2026-11-15"],
    ["2026-03-31", "2026-02-01", "2026-02-28"],
    ["2026-01-10", "2025-12-01", "2025-12-10"],
  ])("from %s covers %s to %s", (today, from, to) => {
    expect(previousToDateRange(today)).toStrictEqual({ from, to });
  });
});

describe("dashboard", () => {
  it("is empty without expenses", () => {
    const result = get("2026-12-15");
    expect(result).toMatchObject({
      hasExpenses: false,
      month: {
        from: "2026-12-01",
        to: "2026-12-15",
        count: 0,
        totalMinor: "0",
      },
      changeBasisPoints: null,
      topFamilies: [],
      topClasses: [],
      recent: [],
    });
    expect(result.trend).toHaveLength(12);
    expect(result.trend[0]).toStrictEqual({
      month: "2026-01",
      totalMinor: "0",
    });
    expect(result.trend.at(-1)?.month).toBe("2026-12");
  });

  it("compares this month so far with the same days of last month", () => {
    add(w.ids.rent, "2026-11-10", 10_000);
    // After the 15th of last month: in the whole month only.
    add(w.ids.food, "2026-11-20", 5_000);
    add(w.ids.rent, "2026-12-01", 12_000);
    add(w.ids.food, "2026-12-14", 3_000);
    // After today: not "so far", not recent.
    const later = add(w.ids.power, "2026-12-20", 1_000);

    const result = get("2026-12-15");
    expect(result.hasExpenses).toBe(true);
    expect(result.month).toStrictEqual({
      from: "2026-12-01",
      to: "2026-12-15",
      count: 2,
      totalMinor: "15000",
    });
    expect(result.previousToDate).toStrictEqual({
      from: "2026-11-01",
      to: "2026-11-15",
      count: 1,
      totalMinor: "10000",
    });
    expect(result.previousMonth).toStrictEqual({
      from: "2026-11-01",
      to: "2026-11-30",
      count: 2,
      totalMinor: "15000",
    });
    expect(result.changeBasisPoints).toBe(5000);
    expect(result.topFamilies).toStrictEqual([
      {
        id: w.ids.housing,
        name: "Housing",
        familyName: null,
        totalMinor: "12000",
        shareBasisPoints: 8000,
      },
      {
        id: w.ids.groceries,
        name: "Groceries",
        familyName: null,
        totalMinor: "3000",
        shareBasisPoints: 2000,
      },
    ]);
    expect(
      result.topClasses.map((item) => [item.name, item.familyName])
    ).toEqual([
      ["Rent", "Housing"],
      ["Food", "Groceries"],
    ]);
    expect(
      result.trend.slice(-2).map((month) => month.totalMinor)
    ).toStrictEqual(["15000", "16000"]);
    expect(result.recent.map((item) => item.spentOn)).toStrictEqual([
      "2026-12-14",
      "2026-12-01",
      "2026-11-20",
      "2026-11-10",
    ]);
    expect(result.recent.map((item) => item.id)).not.toContain(later);
    expect(result.recent[0]).toMatchObject({
      className: "Food",
      familyName: "Groceries",
      amountMinor: 3_000,
    });
  });

  it("keeps the eight latest expenses", () => {
    for (let day = 1; day <= 10; day += 1) {
      add(w.ids.food, `2026-12-${String(day).padStart(2, "0")}`, day * 100);
    }
    const result = get("2026-12-15");
    expect(result.recent).toHaveLength(8);
    expect(result.recent[0]?.spentOn).toBe("2026-12-10");
    expect(result.topClasses).toHaveLength(1);
  });

  it("answers through its handler", () => {
    const handlers = createDashboardHandlers(dashboard);
    expect(
      handlers["dashboard:get"](
        dashboardQuerySchema.parse({ today: "2026-12-15" }),
        CALL_CONTEXT
      )
    ).toMatchObject({ hasExpenses: false });
  });
});
