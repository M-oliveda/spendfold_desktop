/// <reference types="vite/client" />

import type { SpendfoldApi, SpendfoldPrintApi } from "@shared/ipc/api.ts";

declare global {
  // The preload's API (src/preload/api.ts), typed from the IPC contract.
  interface Window {
    readonly spendfold: SpendfoldApi;
    // The print window's preload (src/preload/print.ts); only there.
    readonly spendfoldPrint?: SpendfoldPrintApi;
  }
}
