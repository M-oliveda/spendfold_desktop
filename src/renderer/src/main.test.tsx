import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createFakeApi,
  stubColorScheme,
  TEST_APP_INFO,
  TEST_PREFERENCES,
} from "./test/fake-api.ts";

describe("main", () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = "";
    document.documentElement.lang = "";
    document.documentElement.className = "";
    stubColorScheme(true);
  });

  afterEach(() => {
    document.body.innerHTML = "";
    window.location.hash = "";
  });

  it("mounts the app into #root in main's language and theme", async () => {
    const fake = createFakeApi({
      appInfo: { ...TEST_APP_INFO, language: "es" },
      preferences: { ...TEST_PREFERENCES, language: "es" },
    });
    vi.stubGlobal("spendfold", fake.api);
    const root = document.createElement("div");
    root.id = "root";
    document.body.append(root);

    let unmount: () => void = () => undefined;
    await act(async () => {
      const root = await (await import("./main.tsx")).MOUNTED;
      unmount = () => {
        root.unmount();
      };
    });

    expect(await screen.findByRole("main")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("es");
    expect(document.documentElement).toHaveClass("dark");
    expect(
      await screen.findByRole("heading", { name: "Panel" })
    ).toBeInTheDocument();
    // Unmount before the stubs go, or its effects outlive the test.
    act(unmount);
  });

  it("falls back to English when main cannot answer", async () => {
    vi.stubGlobal("spendfold", createFakeApi().api);
    const root = document.createElement("div");
    root.id = "root";
    document.body.append(root);
    const { mountApp, MOUNTED } = await import("./main.tsx");
    document.documentElement.lang = "";
    const container = document.createElement("div");
    document.body.append(container);
    const failing = createFakeApi();
    const failure = {
      ok: false as const,
      error: { code: "SPF-9001" as const },
    };
    vi.mocked(failing.api.app.getInfo).mockResolvedValue(failure);
    vi.mocked(failing.api.preferences.get).mockResolvedValue(failure);
    // Without the session state, the gate asks again on its own.
    const noSession = createFakeApi();
    vi.mocked(noSession.api.session.getState).mockResolvedValueOnce(failure);
    const second = document.createElement("div");
    document.body.append(second);

    const roots = await act(async () =>
      Promise.all([
        MOUNTED,
        mountApp(container, failing.api),
        mountApp(second, noSession.api),
      ])
    );

    expect(document.documentElement.lang).toBe("en");
    act(() => {
      for (const root of roots) {
        root.unmount();
      }
    });
  });

  it("fails loudly when #root is missing", async () => {
    await expect(import("./main.tsx")).rejects.toThrow(
      "The #root element is missing from index.html."
    );
  });
});
