import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useUiStore } from "@/stores/ui.ts";
import { emptyDashboard, stubSpendfold, unlocked } from "@/test/fake-api.ts";
import { renderApp } from "@/test/render-app.tsx";
import { MAX_CHANGE_BASIS_POINTS } from "@shared/ratios.ts";

import type { IFakeApi } from "@/test/fake-api.ts";
import type { Dashboard } from "@shared/schemas/dashboard.ts";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 15, 10, 0));
  // Recharts sizes its charts with ResizeObserver, which jsdom lacks.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {
        return undefined;
      }

      unobserve(): void {
        return undefined;
      }

      disconnect(): void {
        return undefined;
      }
    }
  );
});

afterEach(() => {
  vi.useRealTimers();
  window.location.hash = "";
  useUiStore.getState().clearNewExpenseRequest();
});

function withDashboard(
  patch: Partial<Dashboard>,
  fake: IFakeApi = stubSpendfold()
): IFakeApi {
  vi.mocked(fake.api.dashboard.get).mockResolvedValue({
    ok: true,
    data: { ...emptyDashboard("2026-12-15"), ...patch },
  });
  return fake;
}

const FULL: Partial<Dashboard> = {
  hasExpenses: true,
  month: {
    from: "2026-12-01",
    to: "2026-12-15",
    count: 3,
    totalMinor: "150000",
  },
  previousToDate: {
    from: "2026-11-01",
    to: "2026-11-15",
    count: 1,
    totalMinor: "100000",
  },
  previousMonth: {
    from: "2026-11-01",
    to: "2026-11-30",
    count: 1,
    totalMinor: "100000",
  },
  changeBasisPoints: 5000,
  topFamilies: [
    {
      id: 1,
      name: "Hogar",
      familyName: null,
      totalMinor: "150000",
      shareBasisPoints: 10_000,
    },
  ],
  topClasses: [
    {
      id: 10,
      name: "Luz",
      familyName: "Hogar",
      totalMinor: "150000",
      shareBasisPoints: 10_000,
    },
  ],
  recent: [
    {
      id: 100,
      spentOn: "2026-12-05",
      amountMinor: 150_000,
      className: "Luz",
      familyName: "Hogar",
    },
  ],
};

describe("DashboardPage", () => {
  it("words a share too small to show instead of 0.0%", async () => {
    renderApp(
      "/",
      withDashboard({
        ...FULL,
        topFamilies: [
          {
            id: 1,
            name: "Hogar",
            familyName: null,
            totalMinor: "100",
            shareBasisPoints: 0,
          },
        ],
      })
    );
    expect(await screen.findByText("< 0.1%")).toBeVisible();
  });

  it("shows this month against last month, the leaders and the latest", async () => {
    const fake = withDashboard(FULL);
    renderApp("/", fake);
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "This month so far",
      })
    ).toBeVisible();
    expect(fake.api.dashboard.get).toHaveBeenCalledWith({
      today: "2026-12-15",
    });
    expect(screen.getAllByText("$1,500.00").length).toBeGreaterThan(0);
    expect(screen.getByText("3 expenses")).toBeVisible();
    expect(screen.getByText("50.0% more this month")).toBeVisible();
    expect(screen.getByText("Dec 1, 2026 – Dec 15, 2026")).toBeVisible();
    expect(screen.getByRole("link", { name: "Hogar" })).toHaveAttribute(
      "href",
      "#/expenses?familyId=1"
    );
    expect(screen.getByRole("link", { name: "Luz" })).toHaveAttribute(
      "href",
      "#/expenses?classId=10"
    );
    expect(screen.getByText("Luz · Hogar")).toBeVisible();
    expect(screen.getByRole("link", { name: "All expenses" })).toBeVisible();
    const trend = screen.getByRole("figure", {
      name: "Total spent each month from January 2026 to December 2026",
    });
    expect(within(trend).getAllByRole("listitem")).toHaveLength(12);
    expect(within(trend).getAllByRole("listitem")[11]).toHaveTextContent(
      "Dec 2026: $0.00"
    );
  });

  it.each([
    [-2500, "25.0% less this month"],
    [0, "The same as last month"],
    [null, "Nothing spent in the same days of last month to compare with."],
  ])("words a change of %s", async (changeBasisPoints, text) => {
    renderApp("/", withDashboard({ ...FULL, changeBasisPoints }));
    expect(await screen.findByText(text)).toBeVisible();
  });

  it("shortens huge totals and changes, keeping the exact figures", async () => {
    renderApp(
      "/",
      withDashboard({
        ...FULL,
        month: {
          from: "2026-12-01",
          to: "2026-12-15",
          count: 3,
          totalMinor: "1000000014171",
        },
        changeBasisPoints: MAX_CHANGE_BASIS_POINTS,
      })
    );
    expect(await screen.findByText("$10B")).toBeVisible();
    // Screen readers (and the tooltip) get the exact total.
    expect(screen.getByText("$10,000,000,141.71")).toHaveClass("sr-only");
    expect(screen.getByText("More than 999% more this month")).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "1,000,000,000.0% more this month",
      })
    ).toBeVisible();
  });

  it("says when nothing was spent this month or until today", async () => {
    renderApp(
      "/",
      withDashboard({ ...FULL, topFamilies: [], topClasses: [], recent: [] })
    );
    expect(
      await screen.findAllByText("Nothing spent this month yet.")
    ).toHaveLength(2);
    expect(screen.getByText("No expenses up to today.")).toBeVisible();
  });

  it("invites editors to add the first expense", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold();
    renderApp("/", fake);
    expect(await screen.findByText("No expenses yet")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "New expense" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Expenses" })
    ).toBeVisible();
    expect(useUiStore.getState().newExpenseRequested).toBe(true);
  });

  it("tells viewers that expenses will show up here", async () => {
    renderApp("/", stubSpendfold({ session: unlocked({ role: "VIEWER" }) }));
    expect(
      await screen.findByText(
        "Your spending will appear here once expenses are added."
      )
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "New expense" })).toBeNull();
  });

  it("shows loading, then an error with a retry", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold();
    vi.mocked(fake.api.dashboard.get).mockResolvedValueOnce({
      ok: false,
      error: { code: "SPF-3001" },
    });
    renderApp("/", fake);
    expect(screen.getByText("Loading the dashboard…")).toBeVisible();
    expect(
      await screen.findByText(
        "Your session is locked. Sign in again to continue."
      )
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No expenses yet")).toBeVisible();
  });
});
