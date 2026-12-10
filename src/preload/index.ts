import { contextBridge, ipcRenderer } from "electron";

import { createSpendfoldApi } from "./api.ts";

/**
 * The API exposed on `window.spendfold`, built from the typed IPC contract
 * (`src/shared/ipc/`). `ipcRenderer` stays inside these closures: never
 * expose it, `require` or a generic `invoke(channel)` (ADR 0005).
 */
export const SPENDFOLD_API = createSpendfoldApi(
  (channel, input) => ipcRenderer.invoke(channel, input),
  (event, listener) => {
    const wrapped = (
      _event: Electron.IpcRendererEvent,
      payload: unknown
    ): void => {
      listener(payload);
    };
    ipcRenderer.on(event, wrapped);
    return () => {
      ipcRenderer.removeListener(event, wrapped);
    };
  }
);

contextBridge.exposeInMainWorld("spendfold", SPENDFOLD_API);
