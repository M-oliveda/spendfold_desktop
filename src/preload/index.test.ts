import { describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => ({
  contextBridge: { exposeInMainWorld: vi.fn() },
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
    expect(Object.keys(SPENDFOLD_API)).toStrictEqual([]);
  });
});
