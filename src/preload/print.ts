import { contextBridge, ipcRenderer } from "electron";

import { createPrintApi } from "./api.ts";

/**
 * The hidden print window's preload (MASTERPLAN 4.8): it exposes only
 * `window.spendfoldPrint` with the `printout:*` channels. `ipcRenderer`
 * stays inside the closure (ADR 0005).
 */
export const SPENDFOLD_PRINT_API = createPrintApi((channel, input) =>
  ipcRenderer.invoke(channel, input)
);

contextBridge.exposeInMainWorld("spendfoldPrint", SPENDFOLD_PRINT_API);
