import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  amountTicks,
  MIN_BAR_PIXELS,
  minBarSize,
  NameTick,
  tooltipText,
} from "@/components/data/totals-chart.tsx";
import { ChartTooltipContent } from "@/components/ui/chart.tsx";
import { useUiStore } from "@/stores/ui.ts";
import { FAMILIES } from "@/test/expenses.ts";
import { stubSpendfold } from "@/test/fake-api.ts";
import { renderApp, renderWithProviders } from "@/test/render-app.tsx";

import { ReportTable } from "./report-table.tsx";

import type { IFakeApi } from "@/test/fake-api.ts";
import type { Report, ReportGroup } from "@shared/schemas/report.ts";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 15, 10, 0));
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
  useUiStore.getState().setPrintHandler(undefined);
  useUiStore.getState().setCommandPaletteOpen(false);
});

type User = ReturnType<typeof userEvent.setup>;

const SUMMARY = {
  count: 3,
  totalMinor: "40000",
  minMinor: 1000,
  maxMinor: 30_000,
};

function rowsOf(groupBy: ReportGroup): Report["rows"] {
  if (groupBy === "month") {
    return [
      {
        key: "2026-11",
        label: "2026-11",
        familyName: null,
        count: 0,
        totalMinor: "0",
        minMinor: null,
        maxMinor: null,
        shareBasisPoints: 0,
      },
      {
        key: "2026-12",
        label: "2026-12",
        familyName: null,
        count: 3,
        totalMinor: "40000",
        minMinor: 1000,
        maxMinor: 30_000,
        shareBasisPoints: 10_000,
      },
    ];
  }
  return [
    {
      key: "1",
      label: groupBy === "class" ? "Luz" : "Hogar",
      familyName: groupBy === "class" ? "Hogar" : null,
      count: 2,
      totalMinor: "30000",
      minMinor: 1000,
      maxMinor: 29_000,
      shareBasisPoints: 7500,
    },
    {
      key: "2",
      label: groupBy === "class" ? "Cine" : "Ocio",
      familyName: groupBy === "class" ? "Ocio" : null,
      count: 1,
      totalMinor: "10000",
      minMinor: 10_000,
      maxMinor: 10_000,
      shareBasisPoints: 2500,
    },
  ];
}

function withReport(fake: IFakeApi = stubSpendfold()): IFakeApi {
  vi.mocked(fake.api.reports.get).mockImplementation((query) => {
    const groupBy = query.groupBy ?? "family";
    return Promise.resolve({
      ok: true,
      data: { groupBy, rows: rowsOf(groupBy), summary: SUMMARY },
    });
  });
  vi.mocked(fake.api.families.options).mockResolvedValue({
    ok: true,
    data: FAMILIES,
  });
  return fake;
}

async function choose(
  user: User,
  label: string,
  option: string
): Promise<void> {
  await user.click(await screen.findByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: option }));
}

function tableRows(): string[][] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      [...row.querySelectorAll("th, td")].map((cell) => cell.textContent)
    );
}

describe("ReportsPage", () => {
  it("reports this year by family as a chart and a table", async () => {
    const fake = withReport();
    renderApp("/reports", fake);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Reports" })
    ).toBeVisible();
    expect(fake.api.reports.get).toHaveBeenCalledWith({
      from: "2026-01-01",
      to: "2026-12-31",
      groupBy: "family",
      familyId: undefined,
    });
    expect(
      await screen.findByRole("figure", {
        name: "Bar chart of the largest families. The table below lists them all.",
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Totals by family" })).toBeVisible();
    expect(tableRows()).toStrictEqual([
      ["Hogar", "2", "$300.00", "75.0%"],
      ["Ocio", "1", "$100.00", "25.0%"],
      ["Total", "3", "$400.00", "100.0%"],
    ]);
  });

  it("groups by class with the family, and by month in full", async () => {
    const user = userEvent.setup();
    renderApp("/reports", withReport());
    await screen.findByRole("table");
    await choose(user, "Group by", "Class");
    expect(
      await screen.findByRole("table", { name: "Totals by class" })
    ).toBeVisible();
    expect(tableRows()[0]).toStrictEqual([
      "Luz",
      "Hogar",
      "2",
      "$300.00",
      "75.0%",
    ]);
    expect(tableRows()[2]).toStrictEqual(["Total", "", "3", "$400.00", "100.0%"]);
    await choose(user, "Group by", "Month");
    expect(
      await screen.findByRole("table", { name: "Totals by month" })
    ).toBeVisible();
    expect(tableRows()[0]).toStrictEqual([
      "November 2026",
      "0",
      "$0.00",
      "0.0%",
    ]);
    expect(window.location.hash).toBe("#/reports?groupBy=month");
  });

  it("keeps to a family and a custom period", async () => {
    const user = userEvent.setup();
    const fake = withReport();
    renderApp("/reports?period=custom&from=2026-03-01&to=2026-03-31", fake);
    await screen.findByRole("table");
    await choose(user, "Family", "Ocio");
    expect(fake.api.reports.get).toHaveBeenLastCalledWith({
      from: "2026-03-01",
      to: "2026-03-31",
      groupBy: "family",
      familyId: 2,
    });
    await choose(user, "Family", "All families");
    expect(vi.mocked(fake.api.reports.get).mock.lastCall?.[0]).toMatchObject({
      familyId: undefined,
    });
  });

  it("refuses a report by month over 120 months without asking main", async () => {
    const fake = withReport();
    renderApp(
      "/reports?period=custom&from=2010-01-01&to=2026-12-31&groupBy=month",
      fake
    );
    expect(
      await screen.findByText(
        "A report by month covers at most 120 months. Choose a shorter period."
      )
    ).toBeVisible();
    expect(fake.api.reports.get).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Print…" })).toBeDisabled();
  });

  it("says when the period has no expenses", async () => {
    renderApp("/reports", stubSpendfold());
    expect(await screen.findByText("Nothing to report")).toBeVisible();
    expect(screen.getByRole("button", { name: "Save as PDF…" })).toBeDisabled();
  });

  it("shows loading, then an error with a retry", async () => {
    const user = userEvent.setup();
    const fake = withReport();
    vi.mocked(fake.api.reports.get).mockResolvedValueOnce({
      ok: false,
      error: { code: "SPF-9001" },
    });
    renderApp("/reports", fake);
    expect(screen.getByText("Loading the report…")).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table")).toBeVisible();
  });

  it("exports the report as CSV", async () => {
    const user = userEvent.setup();
    const fake = withReport();
    renderApp("/reports", fake);
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(fake.api.reports.exportCsv).toHaveBeenCalledWith({
      from: "2026-01-01",
      to: "2026-12-31",
      groupBy: "family",
      familyId: undefined,
    });
  });

  it("prints in the chosen orientation", async () => {
    const user = userEvent.setup();
    const fake = withReport();
    renderApp("/reports", fake);
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: "Print…" }));
    const dialog = await screen.findByRole("dialog", { name: "Print" });
    expect(within(dialog).getByRole("radio", { name: "Portrait" })).toBeChecked();
    await user.click(within(dialog).getByRole("radio", { name: "Landscape" }));
    await user.click(within(dialog).getByRole("button", { name: "Continue" }));
    expect(fake.api.print.report).toHaveBeenCalledWith({
      from: "2026-01-01",
      to: "2026-12-31",
      groupBy: "family",
      familyId: undefined,
      action: "print",
      orientation: "landscape",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("saves a PDF and says so, or shows why it failed", async () => {
    const user = userEvent.setup();
    const fake = withReport();
    renderApp("/reports", fake);
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: "Save as PDF…" }));
    await user.click(
      await screen.findByRole("radio", { name: "Portrait" })
    );
    await user.click(
      screen.getByRole("button", { name: "Choose where to save" })
    );
    expect(
      await screen.findByText("The PDF file was saved.")
    ).toBeInTheDocument();
    expect(vi.mocked(fake.api.print.report).mock.lastCall?.[0]).toMatchObject({
      action: "pdf",
      orientation: "portrait",
    });

    vi.mocked(fake.api.print.report).mockResolvedValueOnce({
      ok: false,
      error: { code: "SPF-2009" },
    });
    await user.click(screen.getByRole("button", { name: "Save as PDF…" }));
    await user.click(
      await screen.findByRole("button", { name: "Choose where to save" })
    );
    expect(
      (await screen.findAllByText(/more than 5,000 rows/u))[0]
    ).toBeInTheDocument();
  });

  it("says nothing when the print or save dialog is cancelled", async () => {
    const user = userEvent.setup();
    const fake = withReport();
    vi.mocked(fake.api.print.report).mockResolvedValue({
      ok: true,
      data: { done: false },
    });
    renderApp("/reports", fake);
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: "Save as PDF…" }));
    await user.click(
      await screen.findByRole("button", { name: "Choose where to save" })
    );
    expect(fake.api.print.report).toHaveBeenCalled();
    expect(screen.queryByText("The PDF file was saved.")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Print…" }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the print options from File → Print… and the palette", async () => {
    const user = userEvent.setup();
    const fake = withReport();
    renderApp("/reports", fake);
    await screen.findByRole("table");
    act(() => {
      fake.emitMenuCommand({ command: "print" });
    });
    expect(await screen.findByRole("dialog", { name: "Print" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    act(() => {
      fake.emitMenuCommand({ command: "openCommandPalette" });
    });
    await user.click(await screen.findByRole("option", { name: /Print…/u }));
    expect(await screen.findByRole("dialog", { name: "Print" })).toBeVisible();
  });

  it("offers printing in the palette before the app info arrives", async () => {
    const fake = withReport();
    renderApp("/reports", fake, { cacheAppInfo: false });
    await screen.findByRole("table");
    act(() => {
      fake.emitMenuCommand({ command: "openCommandPalette" });
    });
    expect(
      await screen.findByRole("option", { name: "Print…" })
    ).toBeVisible();
  });

  it("shows that a printout is being prepared", async () => {
    const user = userEvent.setup();
    const fake = withReport();
    vi.mocked(fake.api.print.report).mockReturnValue(
      new Promise(() => undefined)
    );
    renderApp("/reports", fake);
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: "Print…" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(screen.getByRole("button", { name: "Print…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save as PDF…" })).toBeDisabled();
  });

  it("says when the screen shown has nothing to print", async () => {
    const fake = stubSpendfold();
    renderApp("/families", fake);
    await screen.findByRole("heading", { level: 1, name: "Families" });
    act(() => {
      fake.emitMenuCommand({ command: "print" });
    });
    expect(
      await screen.findByText("This screen has nothing to print.")
    ).toBeInTheDocument();
  });
});

describe("ReportTable", () => {
  it("words a share too small to show instead of 0.0%", () => {
    renderWithProviders(
      <ReportTable
        report={{
          groupBy: "family",
          rows: [
            {
              key: "1",
              label: "Ocio",
              familyName: null,
              count: 1,
              totalMinor: "1000000000000000",
              minMinor: 1000,
              maxMinor: 1000,
              shareBasisPoints: 10_000,
            },
            {
              key: "2",
              label: "Hogar",
              familyName: null,
              count: 1,
              totalMinor: "100",
              minMinor: 100,
              maxMinor: 100,
              shareBasisPoints: 0,
            },
          ],
          summary: { ...SUMMARY, count: 2, totalMinor: "1000000000000100" },
        }}
        currency="USD"
      />
    );
    expect(tableRows()[1]).toStrictEqual(["Hogar", "1", "$1.00", "< 0.1%"]);
  });
});

describe("chart axis", () => {
  it("labels amounts briefly in the regional format", () => {
    expect(amountTicks("USD", "en-US")(1234)).toBe("$1.2K");
  });

  it("keeps a bar of a small total visible, and none for 0", () => {
    expect(minBarSize(0.01)).toBe(MIN_BAR_PIXELS);
    expect(minBarSize(0)).toBe(0);
    expect(minBarSize(null)).toBe(0);
  });

  it("writes each name on one line", () => {
    const tick = {
      fill: "currentColor",
      textAnchor: "end",
      verticalAnchor: "middle",
      x: 140,
      y: 20,
    } as const;
    const named = renderWithProviders(
      <svg>
        <NameTick
          {...tick}
          payload={{ value: "Hogar", coordinate: 20, index: 0, offset: 0 }}
        />
      </svg>
    );
    const text = named.container.querySelector("text");
    expect(text?.textContent).toBe("Hogar");
    expect(text?.querySelectorAll("tspan")).toHaveLength(1);
    const unnamed = renderWithProviders(
      <svg>
        <NameTick
          {...tick}
          payload={{ value: 3, coordinate: 20, index: 0, offset: 0 }}
        />
      </svg>
    );
    expect(unnamed.container.querySelector("text")?.textContent).toBe("");
  });
});

describe("chart tooltip", () => {
  it("shows the hovered bar's label and exact amount", () => {
    const datum = {
      key: "1",
      label: "Hogar",
      totalMinor: "30000",
      formatted: "$300.00",
    };
    const format = tooltipText([datum]);
    expect(format(datum)).toStrictEqual({ label: "Hogar", value: "$300.00" });
    expect(format({})).toStrictEqual({ label: "", value: "" });
    renderWithProviders(
      <ChartTooltipContent
        active
        payload={[{ payload: datum }]}
        format={format}
      />
    );
    expect(screen.getByText("$300.00")).toBeVisible();
  });

  it("shows nothing while no bar is hovered", () => {
    const { container } = renderWithProviders(
      <ChartTooltipContent
        active={false}
        payload={[]}
        format={tooltipText([])}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
