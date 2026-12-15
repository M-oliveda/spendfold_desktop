import { readFile } from "node:fs/promises";
import { join } from "node:path";

import AxeBuilder from "@axe-core/playwright";

import {
  answerSaveDialog,
  createClass,
  createFamily,
  open,
} from "./fixtures/catalog.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

import type { SpendfoldApi } from "../src/shared/ipc/api.ts";
import type { Page } from "@playwright/test";

// Expenses and attachments (MASTERPLAN 4.6 `/expenses`; Phase 7).

/** A valid 1 × 1 PNG, so the preview can decode it. */
const PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
  "base64"
);

/** A one-page PDF with a red rectangle, written by hand (no fixture file). */
function redPdf(): Buffer {
  const content = "1 0 0 rg 50 50 200 100 re f";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Contents 4 0 R >>",
    `<< /Length ${String(content.length)} >>\nstream\n${content}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(out.length);
    out += `${String(index + 1)} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${String(objects.length + 1)}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    out += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\nstartxref\n${String(xref)}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

/** The byte order mark CSV files start with (MASTERPLAN 4.8). */
const BOM = String.fromCodePoint(0xfeff);

/** Today as the app writes it in CSV files: ISO `YYYY-MM-DD`, local time. */
function todayIso(): string {
  const now = new Date();
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

async function axeViolations(page: Page): Promise<unknown[]> {
  const results = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return results.violations.map((violation) => ({
    id: violation.id,
    nodes: violation.nodes.map((node) => node.target),
  }));
}

/** Collects CSP violations the page reports from now on. */
async function watchCsp(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const found: string[] = [];
    Object.assign(window, { cspViolations: found });
    document.addEventListener("securitypolicyviolation", (event) => {
      found.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  return () =>
    page.evaluate(
      () => (window as unknown as { cspViolations: string[] }).cspViolations
    );
}

/** A family "Hogar" with the class "Luz", made through the UI. */
async function makeCatalog(page: Page): Promise<void> {
  await open(page, "/families", "Families");
  await createFamily(page, "Hogar");
  await open(page, "/classes", "Classes");
  await createClass(page, "Hogar", "Luz");
}

test.describe("expenses", () => {
  test("an editor records, previews, edits, exports and deletes an expense", async ({
    electronApp,
    appWindow,
    dataDir,
  }) => {
    await waitForShell(appWindow);
    const cspViolations = await watchCsp(appWindow);
    await makeCatalog(appWindow);
    await appWindow.getByRole("link", { name: "Expenses" }).click();
    await appWindow
      .getByRole("heading", { name: "Expenses", level: 1 })
      .waitFor();
    await expect(
      appWindow.getByText("No expenses in this period")
    ).toBeVisible();
    expect(await axeViolations(appWindow), "empty list").toStrictEqual([]);

    // File → New expense (Ctrl/Cmd+N) opens the side sheet.
    await clickMenuItem(electronApp, "new-expense");
    const sheet = appWindow.getByRole("dialog", { name: "New expense" });
    await sheet.getByRole("combobox", { name: "Class" }).fill("Lu");
    await appWindow.getByRole("option", { name: "Luz" }).click();
    const amount = sheet.getByRole("textbox", { name: "Amount" });
    await amount.fill("1234.5");
    await amount.blur();
    await expect(amount).toHaveValue("1,234.50");
    await sheet.getByRole("textbox", { name: "Receipt number" }).fill("=F-1");
    await sheet.getByRole("textbox", { name: "Notes" }).fill("Diciembre");
    await sheet.locator("input[type=file]").setInputFiles([
      { name: "pixel.png", mimeType: "image/png", buffer: PIXEL_PNG },
      { name: "bill.pdf", mimeType: "application/pdf", buffer: redPdf() },
      {
        name: "anim.gif",
        mimeType: "image/gif",
        buffer: Buffer.from("GIF89a"),
      },
    ]);
    // Checked by content, not by name: the GIF is refused.
    await expect(
      sheet.getByText(/anim\.gif: This type of file can't be attached/u)
    ).toBeVisible();
    expect(await axeViolations(appWindow), "expense sheet").toStrictEqual([]);

    // The image preview decodes a blob: URL under the CSP.
    await sheet.getByRole("button", { name: "Preview pixel.png" }).click();
    const imageDialog = appWindow.getByRole("dialog", { name: "pixel.png" });
    const image = imageDialog.getByRole("img", { name: "pixel.png" });
    await expect
      .poll(() =>
        image.evaluate((element: HTMLImageElement) => element.naturalWidth)
      )
      .toBe(1);
    await imageDialog.getByRole("button", { name: "Close" }).click();

    // PDF.js draws the page: its worker runs from app:// without eval or WASM.
    await sheet.getByRole("button", { name: "Preview bill.pdf" }).click();
    const pdfDialog = appWindow.getByRole("dialog", { name: "bill.pdf" });
    const page = pdfDialog.getByRole("img", { name: "Page 1 of 1" });
    await expect
      .poll(() =>
        page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
          // The rectangle sits at 50–250 × 150–250 in a 300-point page.
          const x = Math.round(canvas.width * (150 / 300));
          const y = Math.round(canvas.height * (200 / 300));
          return [
            ...(canvas.getContext("2d")?.getImageData(x, y, 1, 1).data ?? []),
          ];
        })
      )
      .toStrictEqual([255, 0, 0, 255]);
    expect(await axeViolations(appWindow), "PDF preview").toStrictEqual([]);
    await pdfDialog.getByRole("button", { name: "Close" }).click();

    await sheet.getByRole("button", { name: "Add expense" }).click();
    await expect(sheet).toBeHidden();
    const openLuz = appWindow.getByRole("button", {
      name: /^Open the expense of .*, Luz, \$1,234\.50$/u,
    });
    await expect(openLuz).toBeVisible();
    const totals = appWindow.getByRole("region", { name: "Totals" });
    await expect(totals.getByText("$1,234.50").first()).toBeVisible();
    expect(await axeViolations(appWindow), "list with rows").toStrictEqual([]);

    // Edit: remove the PDF.
    await openLuz.click();
    const edit = appWindow.getByRole("dialog", { name: "Edit expense" });
    await edit.getByRole("button", { name: "Remove bill.pdf" }).click();
    await edit.getByRole("button", { name: "Save changes" }).click();
    await expect(edit).toBeHidden();
    await expect(
      appWindow
        .getByRole("row", { name: /Luz/u })
        .getByRole("cell", { name: "1", exact: true })
    ).toBeVisible();

    // Hide from print (D30).
    await appWindow
      .getByRole("button", { name: /^Hide from print: /u })
      .click();
    await expect(
      appWindow.getByText("1 expense hidden from print.")
    ).toBeVisible();

    // CSV: ISO date, plain decimal, currency column, formula guard.
    const csv = join(dataDir, "expenses.csv");
    await answerSaveDialog(electronApp, csv);
    await appWindow.getByRole("button", { name: "Export CSV" }).click();
    await expect(
      appWindow.getByText("The CSV file was saved.").first()
    ).toBeVisible();
    expect(await readFile(csv, "utf8")).toBe(
      `${BOM}Date,Family,Class,Amount,Currency,Receipt number,Notes,Attachments\r\n${todayIso()},Hogar,Luz,1234.50,USD,'=F-1,Diciembre,1\r\n`
    );

    // Save a copy of the attachment: the same bytes, where the user chose.
    await openLuz.click();
    const again = appWindow.getByRole("dialog", { name: "Edit expense" });
    const copy = join(dataDir, "copy.png");
    await answerSaveDialog(electronApp, copy);
    await again
      .getByRole("button", { name: "Save a copy of pixel.png" })
      .click();
    await expect(
      appWindow.getByText("The copy was saved.").first()
    ).toBeVisible();
    expect(await readFile(copy)).toStrictEqual(PIXEL_PNG);

    // Delete after confirming.
    await again.getByRole("button", { name: "Delete" }).click();
    await appWindow
      .getByRole("alertdialog", { name: "Delete this expense?" })
      .getByRole("button", { name: "Delete expense" })
      .click();
    await expect(
      appWindow.getByText("No expenses in this period")
    ).toBeVisible();

    expect(await cspViolations()).toStrictEqual([]);
  });

  test("five 10 MB attachments cross IPC in one save", async ({
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await makeCatalog(appWindow);
    const result = await appWindow.evaluate(async () => {
      const size = 10 * 1024 * 1024;
      const files = Array.from({ length: 5 }, (_, index) => {
        const content = new Uint8Array(size);
        content.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, index]);
        return { fileName: `scan-${String(index)}.png`, content };
      });
      const api = (globalThis as unknown as { spendfold: SpendfoldApi })
        .spendfold;
      const options = await api.classes.options();
      if (!options.ok || options.data[0] === undefined) {
        return { ok: false, ms: 0, count: 0 };
      }
      const started = performance.now();
      const saved = await api.expenses.create({
        classId: options.data[0].id,
        spentOn: "2026-12-14",
        amountMinor: 100,
        attachments: files,
      });
      const ms = performance.now() - started;
      return {
        ok: saved.ok,
        ms,
        count: saved.ok ? saved.data.attachmentCount : 0,
      };
    });
    // Recorded in the Phase 7 notes (risk R4); generous for slow CI runners.
    test.info().annotations.push({
      type: "timing",
      description: `5 × 10 MB create over IPC: ${result.ms.toFixed(0)} ms`,
    });
    expect(result).toMatchObject({ ok: true, count: 5 });
    expect(result.ms).toBeLessThan(30_000);
  });

  test("the window and main can format the same currencies", async ({
    electronApp,
    appWindow,
  }) => {
    // Decimals are pinned in src/shared/currencies.ts (ADR 0004), so ICU
    // only formats; a currency the window offers must also exist in main,
    // which writes CSV files and reports.
    await waitForShell(appWindow);
    const inWindow = await appWindow.evaluate(() =>
      Intl.supportedValuesOf("currency")
    );
    const inMain = await electronApp.evaluate(() =>
      Intl.supportedValuesOf("currency")
    );
    expect(inWindow.length).toBeGreaterThan(100);
    expect(inWindow).toStrictEqual(inMain);
  });
});
