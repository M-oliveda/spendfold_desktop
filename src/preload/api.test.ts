import { describe, expect, it, vi } from "vitest";

import { createSpendfoldApi } from "./api.ts";

import type * as channels from "../shared/ipc/channels.ts";

describe("createSpendfoldApi", () => {
  it("groups one method per channel by namespace, plus on", () => {
    const api = createSpendfoldApi(vi.fn(), vi.fn());
    expect(Object.keys(api).sort()).toStrictEqual([
      "app",
      "attachments",
      "audit",
      "auth",
      "backup",
      "classes",
      "clipboard",
      "dashboard",
      "expenses",
      "families",
      "log",
      "on",
      "preferences",
      "print",
      "reports",
      "session",
      "settings",
      "setup",
      "users",
    ]);
    expect(Object.keys(api.app)).toStrictEqual(["getInfo"]);
    expect(Object.keys(api.auth)).toStrictEqual([
      "signIn",
      "recover",
      "changePassword",
      "lock",
    ]);
    expect(Object.keys(api.log)).toStrictEqual(["write"]);
    expect(Object.keys(api.preferences)).toStrictEqual(["get", "update"]);
    expect(Object.keys(api.on)).toStrictEqual([
      "sessionLocked",
      "preferencesChanged",
      "menuCommand",
    ]);
  });

  it("freezes the API and every group", () => {
    const api = createSpendfoldApi(vi.fn(), vi.fn());
    expect(Object.isFrozen(api)).toBe(true);
    expect(Object.isFrozen(api.app)).toBe(true);
    expect(Object.isFrozen(api.on)).toBe(true);
  });

  it("has no generic invoke", () => {
    const api = createSpendfoldApi(vi.fn(), vi.fn());
    expect(JSON.stringify(Object.keys(api))).not.toContain("invoke");
  });

  it("sends the channel name and input", async () => {
    const invoke = vi.fn(() => Promise.resolve("result"));
    const api = createSpendfoldApi(invoke, vi.fn());
    await expect(
      api.log.write({ level: "info", message: "hello" })
    ).resolves.toBe("result");
    expect(invoke).toHaveBeenCalledWith("log:write", {
      level: "info",
      message: "hello",
    });
  });

  it("subscribes to an event and returns its unsubscribe function", () => {
    const unsubscribe = vi.fn();
    const subscribe = vi.fn(() => unsubscribe);
    const listener = vi.fn();
    const api = createSpendfoldApi(vi.fn(), subscribe);
    expect(api.on.sessionLocked(listener)).toBe(unsubscribe);
    expect(subscribe).toHaveBeenCalledWith("session:locked", listener);
  });
});

describe("createSpendfoldApi with a reserved namespace", () => {
  it("refuses a channel in the on namespace", async () => {
    vi.resetModules();
    vi.doMock("../shared/ipc/channels.ts", async (importOriginal) => ({
      ...(await importOriginal<typeof channels>()),
      IPC_CHANNELS: ["on:something"],
    }));
    const { createSpendfoldApi: create } = await import("./api.ts");
    expect(() => create(vi.fn(), vi.fn())).toThrow(
      'The namespace "on" is reserved: on:something'
    );
    vi.doUnmock("../shared/ipc/channels.ts");
  });
});
