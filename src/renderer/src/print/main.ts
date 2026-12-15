// No Zod here: the page validates nothing, main does (MASTERPLAN 4.2).
import "./print.css";

import { renderPrintout } from "./print-page.ts";

import type { SpendfoldPrintApi } from "@shared/ipc/api.ts";

/**
 * The print window's page (MASTERPLAN 4.8): asks main for the printout,
 * lays it out, waits for the bundled font, then tells main it may print.
 * When main cannot answer (the session locked), it does nothing: main
 * closes the window.
 */
export async function printPage(
  container: HTMLElement,
  api: SpendfoldPrintApi | undefined,
  fontsReady: Promise<unknown>
): Promise<void> {
  if (api === undefined) {
    throw new Error("The print page needs the print preload.");
  }
  const model = await api.getModel();
  if (!model.ok) {
    return;
  }
  renderPrintout(container, model.data);
  await fontsReady;
  await api.rendered();
}

const container = document.getElementById("printout");
if (container === null) {
  throw new Error("The #printout element is missing from print.html.");
}
/** The page's work, once done (tests await it). */
export const PRINTED: Promise<void> = printPage(
  container,
  window.spendfoldPrint,
  document.fonts.ready
);
