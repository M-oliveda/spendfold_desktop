import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { usePrintSelectionStore } from "@/stores/print-selection.ts";
import { useUiStore } from "@/stores/ui.ts";
import { CINE, CLASSES, LUZ, withExpenses } from "@/test/expenses.ts";
import { renderApp } from "@/test/render-app.tsx";

import type { IFakeApi } from "@/test/fake-api.ts";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 14, 10, 0));
});

afterEach(() => {
  vi.useRealTimers();
  window.location.hash = "";
  usePrintSelectionStore.getState().clear();
  useUiStore.getState().clearNewExpenseRequest();
});

type User = ReturnType<typeof userEvent.setup>;

function lastQuery(fake: IFakeApi): unknown {
  return vi.mocked(fake.api.expenses.list).mock.lastCall?.[0];
}

async function choose(
  user: User,
  label: string,
  option: string
): Promise<void> {
  await user.click(await screen.findByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: option }));
}

const OPEN_LUZ = "Open the expense of Dec 5, 2026, Luz, $1,234.56";

describe("ExpensesPage", () => {
  it("lists this month's expenses with their totals", async () => {
    const fake = withExpenses();
    renderApp("/expenses", fake);
    expect(
      await screen.findByRole("heading", { name: "Expenses", level: 1 })
    ).toBeVisible();
    const row = (await screen.findByRole("button", { name: OPEN_LUZ })).closest(
      "tr"
    );
    expect(row).not.toBeNull();
    expect(
      within(row as HTMLElement)
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
    ).toStrictEqual([
      "Dec 5, 2026",
      "Hogar",
      "Luz",
      "F-1",
      "2",
      "$1,234.56",
      "",
    ]);
    const totals = screen.getByRole("region", { name: "Totals" });
    expect(within(totals).getByText("$1,243.56")).toBeVisible();
    expect(within(totals).getByText("$621.78")).toBeVisible();
    expect(within(totals).getByText("$9.00")).toBeVisible();
    expect(lastQuery(fake)).toStrictEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      familyId: undefined,
      classId: undefined,
      amountMin: undefined,
      amountMax: undefined,
      attachments: "any",
      search: undefined,
      sort: "spentOn",
      direction: "desc",
      page: 1,
      pageSize: 25,
    });
  });

  it("shows the empty totals of a page that has none", async () => {
    const fake = withExpenses([], { total: 0 });
    renderApp("/expenses?search=zzz", fake);
    expect(await screen.findByText("Nothing matches")).toBeVisible();
  });

  it("says when the period has no expenses, for editors and viewers", async () => {
    renderApp("/expenses", withExpenses([]));
    expect(
      await screen.findByText("Add an expense, or choose another period.")
    ).toBeVisible();
    window.location.hash = "";
    renderApp("/expenses", withExpenses([], { role: "VIEWER" }));
    expect(
      await screen.findByText(
        "Choose another period, or ask an editor to add expenses."
      )
    ).toBeVisible();
  });

  it("asks for a class first when there is none", async () => {
    renderApp("/expenses", withExpenses([], { classes: [] }));
    expect(await screen.findByText("Add a class first")).toBeVisible();
    expect(screen.getByRole("link", { name: "Classes" })).toHaveAttribute(
      "href",
      "#/classes"
    );
    expect(screen.getByRole("button", { name: "New expense" })).toBeDisabled();
  });

  it("shows a failed load with a retry", async () => {
    const fake = withExpenses();
    vi.mocked(fake.api.expenses.list).mockResolvedValue({
      ok: false,
      error: { code: "SPF-9001" },
    });
    const user = userEvent.setup();
    renderApp("/expenses", fake);
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(fake.api.expenses.list).toHaveBeenCalledTimes(2);
  });

  it("changes the period: a preset, or a custom range", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    renderApp("/expenses", fake);
    await choose(user, "Period", "Last month");
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        from: "2026-11-01",
        to: "2026-11-30",
      });
    });
    expect(window.location.hash).toBe("#/expenses?period=lastMonth");

    await choose(user, "Period", "Custom range");
    await waitFor(() => {
      expect(window.location.hash).toBe(
        "#/expenses?period=custom&from=2026-11-01&to=2026-11-30"
      );
    });
    await user.click(screen.getByRole("button", { name: /^From, /u }));
    await user.click(
      await screen.findByRole("button", { name: /December 3rd/u })
    );
    // A start after the end moves the end along.
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        from: "2026-12-03",
        to: "2026-12-03",
      });
    });
    await user.click(screen.getByRole("button", { name: /^To, /u }));
    await user.click(
      await screen.findByRole("button", { name: /December 1st/u })
    );
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        from: "2026-12-01",
        to: "2026-12-01",
      });
    });

    await choose(user, "Period", "This year");
    await waitFor(() => {
      expect(window.location.hash).toBe("#/expenses?period=thisYear");
    });
  });

  it("filters by family, class, amount, attachments and text", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    renderApp("/expenses?classId=20", fake);
    // A class of another family would match nothing, so it is dropped.
    await choose(user, "Family", "Hogar");
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        familyId: 1,
        classId: undefined,
      });
    });

    const klass = screen.getByRole("combobox", { name: "Class" });
    await user.click(klass);
    expect(screen.queryByRole("option", { name: "Cine" })).toBeNull();
    await user.click(screen.getByRole("option", { name: "Agua" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ familyId: 1, classId: 11 });
    });
    // The same family keeps the class.
    await choose(user, "Family", "Hogar");
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ classId: 11 });
    });
    await user.click(screen.getByRole("button", { name: "Clear the class" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ classId: undefined });
    });
    await choose(user, "Family", "All families");
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ familyId: undefined });
    });

    const min = screen.getByRole("textbox", { name: "Minimum amount" });
    const max = screen.getByRole("textbox", { name: "Maximum amount" });
    await user.type(min, "10.5");
    await user.tab();
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ amountMin: 1050 });
    });
    expect(min).toHaveValue("10.50");
    await user.type(max, "5");
    await user.tab();
    expect(
      await screen.findByText("The start must not come after the end.")
    ).toBeVisible();
    await user.clear(max);
    await user.type(max, "abc");
    await user.tab();
    expect(
      await screen.findByText(
        "Type an amount, with no more decimals than the currency has."
      )
    ).toBeVisible();
    await user.clear(max);
    await user.type(max, "20");
    await user.tab();
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        amountMin: 1050,
        amountMax: 2000,
      });
    });
    await user.clear(min);
    await user.type(min, "30");
    await user.tab();
    expect(
      await screen.findByText("The start must not come after the end.")
    ).toBeVisible();
    await user.clear(min);
    await user.tab();
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ amountMin: undefined });
    });

    await choose(user, "Attachments", "With attachments");
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ attachments: "with" });
    });
    await user.type(
      screen.getByRole("searchbox", {
        name: "Search receipt numbers and notes",
      }),
      "factura{Enter}"
    );
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ search: "factura" });
    });

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#/expenses");
    });
    expect(max).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  it("sorts, pages, and exports the filtered list as CSV", async () => {
    const fake = withExpenses([LUZ, CINE], { total: 60 });
    const user = userEvent.setup();
    renderApp("/expenses", fake);
    await user.click(await screen.findByRole("button", { name: "Amount" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        sort: "amount",
        direction: "asc",
      });
    });
    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ page: 2 });
    });
    await user.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(fake.api.expenses.exportCsv).toHaveBeenCalledWith({
      from: "2026-12-01",
      to: "2026-12-31",
      familyId: undefined,
      classId: undefined,
      amountMin: undefined,
      amountMax: undefined,
      attachments: "any",
      search: undefined,
      sort: "amount",
      direction: "asc",
    });
  });

  it("hides rows from print and shows them again (D30)", async () => {
    const user = userEvent.setup();
    renderApp("/expenses", withExpenses());
    const hide = await screen.findByRole("button", {
      name: "Hide from print: Dec 5, 2026, Luz, $1,234.56",
    });
    expect(hide).toHaveAttribute("aria-pressed", "false");
    await user.click(hide);
    expect(hide).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByText("1 expense hidden from print.", { exact: false })
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", {
        name: "Hide from print: Dec 7, 2026, Cine, $9.00",
      })
    );
    expect(
      screen.getByText("2 expenses hidden from print.", { exact: false })
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Show all in print" }));
    expect(hide).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText(/hidden from print/u)).toBeNull();
  });

  it("prints the list without the rows hidden from print", async () => {
    const user = userEvent.setup();
    const fake = withExpenses();
    renderApp("/expenses", fake);
    await user.click(
      await screen.findByRole("button", {
        name: "Hide from print: Dec 5, 2026, Luz, $1,234.56",
      })
    );
    await user.click(screen.getByRole("button", { name: "Print…" }));
    const dialog = await screen.findByRole("dialog", { name: "Print" });
    expect(
      within(dialog).getByRole("radio", { name: "Landscape" })
    ).toBeChecked();
    await user.click(within(dialog).getByRole("radio", { name: "Portrait" }));
    await user.click(within(dialog).getByRole("button", { name: "Continue" }));
    expect(fake.api.print.expenses).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "2026-12-01",
        to: "2026-12-31",
        action: "print",
        orientation: "portrait",
        hiddenIds: [LUZ.id],
      })
    );
  });

  it("has nothing to print while the list is empty", async () => {
    renderApp("/expenses", withExpenses([]));
    expect(
      await screen.findByRole("button", { name: "Print…" })
    ).toBeDisabled();
  });

  it("opens the side sheet for a new expense and for a row", async () => {
    const user = userEvent.setup();
    renderApp("/expenses", withExpenses());
    await user.click(
      await screen.findByRole("button", { name: "New expense" })
    );
    expect(
      await screen.findByRole("dialog", { name: "New expense" })
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await user.click(screen.getByRole("button", { name: OPEN_LUZ }));
    expect(
      await screen.findByRole("dialog", { name: "Edit expense" })
    ).toBeVisible();
  });

  it("opens a new expense from the native menu", async () => {
    const fake = withExpenses();
    const { emitMenuCommand } = fake;
    renderApp("/", fake);
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    act(() => {
      emitMenuCommand({ command: "newExpense" });
    });
    expect(
      await screen.findByRole("dialog", { name: "New expense" })
    ).toBeVisible();
    expect(window.location.hash).toBe("#/expenses");
  });

  it("ignores a new-expense request from a viewer", async () => {
    useUiStore.getState().requestNewExpense();
    renderApp("/expenses", withExpenses([LUZ], { role: "VIEWER" }));
    await screen.findByRole("button", { name: OPEN_LUZ });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "New expense" })).toBeNull();
  });

  it("starts a new expense from the command palette, for editors", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    renderApp("/", fake);
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    act(() => {
      fake.emitMenuCommand({ command: "openCommandPalette" });
    });
    await user.click(
      await screen.findByRole("option", { name: /New expense/u })
    );
    expect(
      await screen.findByRole("dialog", { name: "New expense" })
    ).toBeVisible();
  });

  it("shows a viewer the expense read-only", async () => {
    const user = userEvent.setup();
    renderApp("/expenses", withExpenses([LUZ], { role: "VIEWER" }));
    await user.click(await screen.findByRole("button", { name: OPEN_LUZ }));
    const sheet = await screen.findByRole("dialog", { name: "Expense" });
    expect(await within(sheet).findByText("$1,234.56")).toBeVisible();
    expect(within(sheet).getByText("Hogar")).toBeVisible();
    expect(within(sheet).queryByRole("textbox")).toBeNull();
    expect(
      within(sheet).queryByRole("button", { name: /^Remove/u })
    ).toBeNull();
    const [close] = within(sheet).getAllByRole("button", { name: "Close" });
    expect(close).toBeDefined();
    await user.click(close ?? sheet);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("formats amounts in the app-wide currency", async () => {
    renderApp("/expenses", withExpenses([CINE], { currency: "JPY" }));
    expect(
      await screen.findByRole("button", {
        name: "Open the expense of Dec 7, 2026, Cine, ¥900",
      })
    ).toBeVisible();
    expect(CLASSES).toHaveLength(3);
  });
});
