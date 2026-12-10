import { contextBridge } from "electron";

/**
 * The API exposed on `window.spendfold`. It is empty until Phase 2 builds it
 * from the typed IPC contract (`src/shared/ipc/contract.ts`). Never expose
 * `ipcRenderer`, `require` or a generic `invoke(channel)` here.
 */
export const SPENDFOLD_API = Object.freeze({});

contextBridge.exposeInMainWorld("spendfold", SPENDFOLD_API);
