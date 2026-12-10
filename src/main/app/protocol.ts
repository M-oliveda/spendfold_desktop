import { readFile } from "node:fs/promises";

import { protocol } from "electron";

import { APP_SCHEME, createAppResponse } from "./app-protocol.ts";

/**
 * Registers `app://` as a standard, secure scheme. Electron requires this
 * before the `ready` event.
 */
export function registerAppScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_SCHEME,
      privileges: { standard: true, secure: true },
    },
  ]);
}

/**
 * Serves the renderer build from `rendererDir` on `app://spendfold/`, with
 * the Content-Security-Policy on every response. Call after `ready`.
 */
export function handleAppProtocol(rendererDir: string): void {
  protocol.handle(APP_SCHEME, (request) =>
    createAppResponse(request, rendererDir, (path) => readFile(path))
  );
}
