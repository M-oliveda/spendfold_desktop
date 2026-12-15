import { describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => ({
  contextBridge: { exposeInMainWorld: vi.fn() },
  ipcRenderer: {
    invoke: vi.fn(() => Promise.resolve({ ok: true, data: null })),
  },
}));

vi.mock("electron", () => electron);

describe("print preload", () => {
  it("exposes only the frozen print API", async () => {
    const { SPENDFOLD_PRINT_API } = await import("./print.ts");

    expect(electron.contextBridge.exposeInMainWorld).toHaveBeenCalledOnce();
    expect(electron.contextBridge.exposeInMainWorld).toHaveBeenCalledWith(
      "spendfoldPrint",
      SPENDFOLD_PRINT_API
    );
    expect(Object.isFrozen(SPENDFOLD_PRINT_API)).toBe(true);
    expect(Object.keys(SPENDFOLD_PRINT_API)).toStrictEqual([
      "getModel",
      "rendered",
    ]);
  });

  it("invokes the print channels through ipcRenderer", async () => {
    const { SPENDFOLD_PRINT_API } = await import("./print.ts");
    await SPENDFOLD_PRINT_API.getModel();
    await SPENDFOLD_PRINT_API.rendered();
    expect(electron.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      1,
      "printout:getModel",
      undefined
    );
    expect(electron.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      2,
      "printout:rendered",
      undefined
    );
  });
});
