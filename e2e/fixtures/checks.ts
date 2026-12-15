import AxeBuilder from "@axe-core/playwright";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

import type { Page } from "@playwright/test";

// Checks several specs share: axe (WCAG 2.2 AA), CSP violations, and the
// text of a PDF the app wrote.

/** The axe violations on the page, by rule and node. */
export async function axeViolations(page: Page): Promise<unknown[]> {
  // Legacy mode runs axe inside the page: the default opens a helper page,
  // which Electron does not support (Target.createTarget).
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
export async function watchCsp(page: Page): Promise<() => Promise<string[]>> {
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

/** The text of each page of a PDF file, and each page's size in points. */
export async function pdfPages(
  data: Uint8Array
): Promise<{ readonly text: string; readonly width: number }[]> {
  // No WebAssembly, like the app's own preview (ADR 0005).
  const document = await getDocument({ data, useWasm: false }).promise;
  const pages = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    const page = await document.getPage(number);
    const content = await page.getTextContent();
    pages.push({
      text: content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" "),
      width: Math.round(page.getViewport({ scale: 1 }).width),
    });
  }
  return pages;
}
