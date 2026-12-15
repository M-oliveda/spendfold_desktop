import { readFile } from "node:fs/promises";
import { join } from "node:path";

import {
  answerSaveDialog,
  createClass,
  createFamily,
  open,
} from "./fixtures/catalog.ts";
import { axeViolations, pdfPages, watchCsp } from "./fixtures/checks.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

import type { SpendfoldApi } from "../src/shared/ipc/api.ts";
import type { Page } from "@playwright/test";

// Dashboard, reports, printing and PDF (MASTERPLAN 4.6, 4.8; Phase 8).
// The system print dialog cannot be driven by Playwright, so printing is
// checked by hand on each OS; PDFs go through the same print window.

/** The byte order mark CSV files start with (MASTERPLAN 4.8). */
const BOM = String.fromCodePoint(0xfeff);

/** Today as ISO `YYYY-MM-DD`, local time, like the app's "today". */
function todayIso(): string {
  const now = new Date();
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Two families with a class each, made through the UI, and two expenses
 * dated today, made through the API to keep the test short.
 */
async function makeData(page: Page): Promise<void> {
  await open(page, "/families", "Families");
  await createFamily(page, "Hogar");
  await createFamily(page, "Ocio");
  await open(page, "/classes", "Classes");
  await createClass(page, "Hogar", "Luz");
  await createClass(page, "Ocio", "Cine");
  const saved = await page.evaluate(async (today) => {
    const api = (globalThis as unknown as { spendfold: SpendfoldApi })
      .spendfold;
    const options = await api.classes.options();
    if (!options.ok) {
      return false;
    }
    const idOf = (name: string): number =>
      options.data.find((option) => option.name === name)?.id ?? 0;
    const results = await Promise.all([
      api.expenses.create({
        classId: idOf("Luz"),
        spentOn: today,
        amountMinor: 123_450,
        attachments: [],
      }),
      api.expenses.create({
        classId: idOf("Cine"),
        spentOn: today,
        amountMinor: 900,
        attachments: [],
      }),
    ]);
    return results.every((result) => result.ok);
  }, todayIso());
  expect(saved).toBe(true);
}

test.describe("dashboard, reports and PDF", () => {
  test("the dashboard and a report show the month, export CSV and PDF", async ({
    electronApp,
    appWindow,
    dataDir,
  }) => {
    await waitForShell(appWindow);
    const cspViolations = await watchCsp(appWindow);
    await makeData(appWindow);

    // Dashboard (F1).
    await open(appWindow, "/", "Dashboard");
    const month = appWindow
      .getByRole("heading", { name: "This month so far", level: 2 })
      .locator("../..");
    await expect(month.getByText("$1,243.50")).toBeVisible();
    await expect(month.getByText("2 expenses")).toBeVisible();
    await expect(
      appWindow.getByRole("link", { name: "Hogar", exact: true })
    ).toBeVisible();
    expect(await axeViolations(appWindow), "dashboard").toStrictEqual([]);

    // Reports (F2), from the sidebar.
    await appWindow.getByRole("link", { name: "Reports" }).click();
    await appWindow
      .getByRole("heading", { name: "Reports", level: 1 })
      .waitFor();
    const table = appWindow.getByRole("table", { name: "Totals by family" });
    await expect(table.getByRole("row")).toHaveCount(4);
    await expect(
      table.getByRole("row", { name: /^Hogar 1 \$1,234\.50 99\.3%$/u })
    ).toBeVisible();
    await expect(
      appWindow.getByRole("figure", { name: /largest families/u })
    ).toBeVisible();
    expect(await axeViolations(appWindow), "report").toStrictEqual([]);

    // CSV of the report: plain decimals and shares.
    const csv = join(dataDir, "report.csv");
    await answerSaveDialog(electronApp, csv);
    await appWindow.getByRole("button", { name: "Export CSV" }).click();
    await expect(
      appWindow.getByText("The CSV file was saved.").first()
    ).toBeVisible();
    expect(await readFile(csv, "utf8")).toBe(
      `${BOM}Family,Expenses,Amount,Currency,Share\r\nHogar,1,1234.50,USD,99.28\r\nOcio,1,9.00,USD,0.72\r\n`
    );

    // PDF of the report, portrait, from the print window.
    const reportPdf = join(dataDir, "report.pdf");
    await answerSaveDialog(electronApp, reportPdf);
    await appWindow.getByRole("button", { name: "Save as PDF…" }).click();
    const options = appWindow.getByRole("dialog", { name: "Save as PDF" });
    expect(await axeViolations(appWindow), "print options").toStrictEqual([]);
    await options.getByRole("button", { name: "Choose where to save" }).click();
    await expect(
      appWindow.getByText("The PDF file was saved.").first()
    ).toBeVisible();
    const [reportPage, extra] = await pdfPages(
      new Uint8Array(await readFile(reportPdf))
    );
    expect(extra).toBeUndefined();
    expect(reportPage?.text).toContain("Spendfold");
    expect(reportPage?.text).toContain("Report by family");
    expect(reportPage?.text).toContain("$1,234.50");
    expect(reportPage?.text).toContain("1 / 1");
    // Letter is 612 points wide in portrait (the runner's regional format
    // is en-US); A4 would be 595.
    expect([595, 612]).toContain(reportPage?.width);

    // Expenses: a PDF without the row hidden from print (D30).
    await open(appWindow, "/expenses", "Expenses");
    await appWindow
      .getByRole("button", { name: /^Hide from print: .*Luz/u })
      .click();
    const expensesPdf = join(dataDir, "expenses.pdf");
    await answerSaveDialog(electronApp, expensesPdf);
    await clickMenuItem(electronApp, "print");
    await expect(
      appWindow.getByRole("dialog", { name: "Print" })
    ).toBeVisible();
    await appWindow.keyboard.press("Escape");
    await appWindow.getByRole("button", { name: "Save as PDF…" }).click();
    await appWindow
      .getByRole("dialog", { name: "Save as PDF" })
      .getByRole("button", { name: "Choose where to save" })
      .click();
    // The report's "saved" toast may still show: wait for the file itself.
    await expect
      .poll(() =>
        readFile(expensesPdf).then(
          () => true,
          () => false
        )
      )
      .toBe(true);
    const [expensesPage] = await pdfPages(
      new Uint8Array(await readFile(expensesPdf))
    );
    expect(expensesPage?.text).toContain("Cine");
    expect(expensesPage?.text).not.toContain("Luz");
    expect(expensesPage?.text).toContain("1 expense hidden from print.");
    // Landscape: wider than tall.
    expect([792, 842]).toContain(expensesPage?.width);

    expect(await cspViolations()).toStrictEqual([]);
  });

  test("the print window's channels are not in the main window", async ({
    appWindow,
  }) => {
    await waitForShell(appWindow);
    const names = await appWindow.evaluate(() =>
      Object.keys(
        (globalThis as unknown as { spendfold: SpendfoldApi }).spendfold
      )
    );
    expect(names).toContain("print");
    expect(names).not.toContain("printout");
  });
});
