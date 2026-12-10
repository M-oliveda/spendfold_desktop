import { describe, expect, it } from "vitest";

import { createSecureWebPreferences } from "./web-preferences.ts";

describe("createSecureWebPreferences", () => {
  it("isolates and sandboxes the renderer with no Node.js access", () => {
    const preferences = createSecureWebPreferences(
      "/app/out/preload/index.cjs"
    );

    expect(preferences).toStrictEqual({
      preload: "/app/out/preload/index.cjs",
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
      navigateOnDragDrop: false,
      webviewTag: false,
    });
  });
});
