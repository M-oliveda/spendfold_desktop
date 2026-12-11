/// <reference types="vite/client" />

import type { SpendfoldApi } from "../../shared/ipc/api.ts";

declare global {
  // The preload's API (src/preload/api.ts), typed from the IPC contract.
  interface Window {
    readonly spendfold: SpendfoldApi;
  }
}
