import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SpendfoldApi } from "../../shared/ipc/api.ts";
import type { Result } from "../../shared/ipc/envelope.ts";
import type { AppInfo } from "../../shared/schemas/app.ts";

const APP_INFO: AppInfo = {
  version: "0.1.0",
  env: "local",
  platform: "linux",
  language: "es",
  regionalLocale: "es-AR",
};

function fakeApi(result: Result<AppInfo>): SpendfoldApi {
  return {
    app: { getInfo: vi.fn(() => Promise.resolve(result)) },
    log: { write: vi.fn() },
    on: { sessionLocked: vi.fn() },
  };
}

describe("main", () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = "";
    document.documentElement.lang = "";
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("mounts the app into #root in main's language", async () => {
    vi.stubGlobal("spendfold", fakeApi({ ok: true, data: APP_INFO }));
    const root = document.createElement("div");
    root.id = "root";
    document.body.append(root);

    await act(async () => {
      await import("./main.tsx");
    });

    expect(await screen.findByRole("main")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("es");
  });

  it("falls back to English when main cannot answer", async () => {
    vi.stubGlobal("spendfold", fakeApi({ ok: true, data: APP_INFO }));
    const root = document.createElement("div");
    root.id = "root";
    document.body.append(root);
    const { mountApp } = await import("./main.tsx");
    document.documentElement.lang = "";
    const container = document.createElement("div");
    document.body.append(container);

    await act(async () => {
      await mountApp(
        container,
        fakeApi({ ok: false, error: { code: "SPF-9001" } })
      );
    });

    expect(document.documentElement.lang).toBe("en");
  });

  it("fails loudly when #root is missing", async () => {
    await expect(import("./main.tsx")).rejects.toThrow(
      "The #root element is missing from index.html."
    );
  });
});
