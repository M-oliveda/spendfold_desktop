import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DateField } from "@/components/form/date-field.tsx";
import { useRegional } from "@/hooks/use-regional.ts";
import { usePrintSelectionStore } from "@/stores/print-selection.ts";
import { withExpenses } from "@/test/expenses.ts";
import { stubSpendfold } from "@/test/fake-api.ts";
import { renderApp, renderWithProviders } from "@/test/render-app.tsx";

import { SummaryBar } from "./summary-bar.tsx";
import { expenseUrlSchema, resolvePeriod } from "./zod.ts";

import type { IFakeApi } from "@/test/fake-api.ts";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 14, 10, 0));
});

afterEach(() => {
  vi.useRealTimers();
  window.location.hash = "";
});

function lastQuery(fake: IFakeApi): unknown {
  return vi.mocked(fake.api.expenses.list).mock.lastCall?.[0];
}

describe("the address of the Expenses list", () => {
  it("needs both dates, in order, for a custom range", () => {
    expect(
      expenseUrlSchema.safeParse({ period: "custom", from: "2026-12-01" })
        .success
    ).toBe(false);
    expect(
      expenseUrlSchema.safeParse({
        period: "custom",
        from: "2026-12-02",
        to: "2026-12-01",
      }).success
    ).toBe(false);
  });

  it("falls back to today for a custom range without dates", () => {
    const query = expenseUrlSchema.parse({});
    expect(
      resolvePeriod({ ...query, period: "custom" }, "2026-12-14")
    ).toStrictEqual({ from: "2026-12-14", to: "2026-12-14" });
  });
});

describe("SummaryBar", () => {
  it("shows dashes when nothing matches", () => {
    renderWithProviders(
      <SummaryBar
        summary={{ count: 0, totalMinor: "0", minMinor: null, maxMinor: null }}
        currency="EUR"
      />
    );
    const totals = screen.getByRole("region", { name: "Totals" });
    expect(within(totals).getByText("€0.00")).toBeVisible();
    expect(within(totals).getAllByText("—")).toHaveLength(3);
  });

  it("shortens totals from a million up and keeps the exact amounts", () => {
    renderWithProviders(
      <SummaryBar
        summary={{
          count: 2090,
          totalMinor: "1000000014171",
          minMinor: 1,
          maxMinor: 1_000_000_000_000_000,
        }}
        currency="USD"
      />
    );
    const totals = screen.getByRole("region", { name: "Totals" });
    expect(within(totals).getByText("2,090")).toBeVisible();
    expect(within(totals).getByText("$10B")).toBeVisible();
    expect(within(totals).getByText("$10T")).toBeVisible();
    expect(within(totals).getByText("$0.01")).toBeVisible();
    expect(
      within(totals).getByRole("button", { name: "$10,000,000,000,000.00" })
    ).toBeVisible();
  });
});

describe("DateField", () => {
  it("asks for a date when there is none, and shows its error", () => {
    renderWithProviders(
      <DateField
        label="When"
        value=""
        onChange={vi.fn()}
        error="required"
      />
    );
    const button = screen.getByRole("button", { name: "When, Choose a date" });
    expect(button).toHaveAttribute("aria-invalid", "true");
    expect(button).toHaveAccessibleDescription("Fill in this field.");
  });
});

describe("useRegional", () => {
  function Probe(): React.JSX.Element {
    const { locale, language } = useRegional();
    return <p>{`${locale} ${language}`}</p>;
  }

  it("uses the defaults until main answers", () => {
    renderWithProviders(<Probe />, stubSpendfold(), { cacheAppInfo: false });
    expect(screen.getByText("en-US en")).toBeVisible();
  });
});

describe("the print selection", () => {
  it("shows a hidden row again when toggled twice", () => {
    const { toggle } = usePrintSelectionStore.getState();
    toggle(5);
    expect(usePrintSelectionStore.getState().hidden.has(5)).toBe(true);
    toggle(5);
    expect(usePrintSelectionStore.getState().hidden.has(5)).toBe(false);
  });
});

describe("ExpensesPage details", () => {
  it("changes the page size", async () => {
    const fake = withExpenses(undefined, { total: 60 });
    const user = userEvent.setup();
    renderApp("/expenses", fake);
    await user.click(
      await screen.findByRole("combobox", { name: "Rows per page" })
    );
    await user.click(await screen.findByRole("option", { name: "100" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ pageSize: 100 });
    });
  });

  it("keeps a custom range in order whichever end moves", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    renderApp("/expenses?period=custom&from=2026-12-03&to=2026-12-10", fake);
    await user.click(await screen.findByRole("button", { name: /^From, /u }));
    await user.click(
      await screen.findByRole("button", { name: /December 5th/u })
    );
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        from: "2026-12-05",
        to: "2026-12-10",
      });
    });
    await user.click(screen.getByRole("button", { name: /^To, /u }));
    await user.click(
      await screen.findByRole("button", { name: /December 20th/u })
    );
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        from: "2026-12-05",
        to: "2026-12-20",
      });
    });
  });

  it("shows the filters before the family and class lists arrive", async () => {
    const fake = withExpenses();
    const never = new Promise<never>(() => undefined);
    vi.mocked(fake.api.families.options).mockReturnValue(never);
    vi.mocked(fake.api.classes.options).mockReturnValue(never);
    renderApp("/expenses", fake);
    expect(
      await screen.findByRole("combobox", { name: "Family" })
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "New expense" })).toBeDisabled();
  });

  it("opens the file picker from its button", async () => {
    const user = userEvent.setup();
    renderApp("/expenses", withExpenses());
    await user.click(
      await screen.findByRole("button", { name: "New expense" })
    );
    const sheet = await screen.findByRole("dialog", { name: "New expense" });
    const input = sheet.querySelector<HTMLInputElement>("input[type=file]");
    const click = vi.spyOn(HTMLInputElement.prototype, "click");
    await user.click(
      within(sheet).getByRole("button", { name: "Choose files" })
    );
    expect(click).toHaveBeenCalled();
    expect(click.mock.contexts[0]).toBe(input);
    click.mockRestore();
  });
});
