import { describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => ({
  contextBridge: { exposeInMainWorld: vi.fn() },
  ipcRenderer: {
    invoke: vi.fn(() => Promise.resolve({ ok: true, data: 1 })),
    on: vi.fn(),
    removeListener: vi.fn(),
  },
}));

vi.mock("electron", () => electron);

describe("preload", () => {
  it("exposes only the frozen spendfold API", async () => {
    const { SPENDFOLD_API } = await import("./index.ts");

    expect(electron.contextBridge.exposeInMainWorld).toHaveBeenCalledOnce();
    expect(electron.contextBridge.exposeInMainWorld).toHaveBeenCalledWith(
      "spendfold",
      SPENDFOLD_API
    );
    expect(Object.isFrozen(SPENDFOLD_API)).toBe(true);
    expect(Object.keys(SPENDFOLD_API).sort()).toStrictEqual([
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
  });

  it("invokes the channel through ipcRenderer", async () => {
    const { SPENDFOLD_API } = await import("./index.ts");
    await expect(SPENDFOLD_API.app.getInfo()).resolves.toStrictEqual({
      ok: true,
      data: 1,
    });
    expect(electron.ipcRenderer.invoke).toHaveBeenCalledWith(
      "app:getInfo",
      undefined
    );
  });

  it("subscribes to events without exposing the Electron event", async () => {
    const { SPENDFOLD_API } = await import("./index.ts");
    const listener = vi.fn();

    const unsubscribe = SPENDFOLD_API.on.sessionLocked(listener);
    const [[event, wrapped]] = electron.ipcRenderer.on.mock
      .calls as unknown as [
      [string, (sender: unknown, payload: unknown) => void],
    ];
    wrapped({ sender: "electron internals" }, undefined);
    unsubscribe();

    expect(event).toBe("session:locked");
    expect(listener).toHaveBeenCalledWith(undefined);
    expect(listener.mock.calls[0]).toHaveLength(1);
    expect(electron.ipcRenderer.removeListener).toHaveBeenCalledWith(
      "session:locked",
      wrapped
    );
  });
});
