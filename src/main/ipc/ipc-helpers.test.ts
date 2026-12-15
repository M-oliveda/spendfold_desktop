import { describe, expect, it, vi } from "vitest";

import { createEventEmitter } from "./events.ts";
import { APP_ORIGIN, createSenderGuard, devOriginOf } from "./sender-guard.ts";

import type { EventPayload } from "../../shared/ipc/contract.ts";
import type { IEventTarget } from "./events.ts";

describe("createSenderGuard", () => {
  const mainFrame = { origin: APP_ORIGIN };

  it("trusts the main window's top frame on app://spendfold", () => {
    const guard = createSenderGuard({
      getMainFrame: () => mainFrame,
      getPrintFrame: () => undefined,
      devOrigin: undefined,
    });
    expect(guard(mainFrame, "main")).toBe(true);
  });

  it("rejects a null frame, another frame, or no window yet", () => {
    const guard = createSenderGuard({
      getMainFrame: () => mainFrame,
      getPrintFrame: () => undefined,
      devOrigin: undefined,
    });
    expect(guard(null, "main")).toBe(false);
    expect(guard({ origin: APP_ORIGIN }, "main")).toBe(false);
    expect(
      createSenderGuard({
        getMainFrame: () => undefined,
        getPrintFrame: () => undefined,
        devOrigin: undefined,
      })(mainFrame, "main")
    ).toBe(false);
  });

  it("rejects the main frame after it navigated to another origin", () => {
    const frame = { origin: "https://evil.example" };
    const guard = createSenderGuard({
      getMainFrame: () => frame,
      getPrintFrame: () => undefined,
      devOrigin: undefined,
    });
    expect(guard(frame, "main")).toBe(false);
  });

  it("trusts the dev server origin only when one is given", () => {
    const frame = { origin: "http://localhost:5173" };
    const withDev = createSenderGuard({
      getMainFrame: () => frame,
      getPrintFrame: () => undefined,
      devOrigin: "http://localhost:5173",
    });
    const packaged = createSenderGuard({
      getMainFrame: () => frame,
      getPrintFrame: () => undefined,
      devOrigin: undefined,
    });
    expect(withDev(frame, "main")).toBe(true);
    expect(packaged(frame, "main")).toBe(false);
  });
});

describe("createSenderGuard with a print window", () => {
  const mainFrame = { origin: APP_ORIGIN };
  const printFrame = { origin: APP_ORIGIN };

  it("keeps each window to its own channels", () => {
    const guard = createSenderGuard({
      getMainFrame: () => mainFrame,
      getPrintFrame: () => printFrame,
      devOrigin: undefined,
    });
    expect(guard(printFrame, "print")).toBe(true);
    expect(guard(mainFrame, "main")).toBe(true);
    expect(guard(printFrame, "main")).toBe(false);
    expect(guard(mainFrame, "print")).toBe(false);
  });

  it("rejects print calls when no printout is being prepared", () => {
    const guard = createSenderGuard({
      getMainFrame: () => mainFrame,
      getPrintFrame: () => undefined,
      devOrigin: undefined,
    });
    expect(guard(printFrame, "print")).toBe(false);
  });
});

describe("devOriginOf", () => {
  it.each([
    ["http://localhost:5173/index.html", "http://localhost:5173"],
    ["https://127.0.0.1:4000/", "https://127.0.0.1:4000"],
    [undefined, undefined],
    ["not a url", undefined],
    ["file:///tmp/index.html", undefined],
  ])("%j gives %j", (url, expected) => {
    expect(devOriginOf(url)).toBe(expected);
  });
});

describe("createEventEmitter", () => {
  function target(destroyed = false): IEventTarget {
    return { send: vi.fn(), isDestroyed: () => destroyed };
  }

  it("sends a validated contract event", () => {
    const window = target();
    createEventEmitter(() => window).emit("session:locked", {
      reason: "manual",
    });
    expect(window.send).toHaveBeenCalledWith("session:locked", {
      reason: "manual",
    });
  });

  it("drops events when there is no window or it is closed", () => {
    const closed = target(true);
    createEventEmitter(() => undefined).emit("session:locked", {
      reason: "manual",
    });
    createEventEmitter(() => closed).emit("session:locked", {
      reason: "manual",
    });
    expect(closed.send).not.toHaveBeenCalled();
  });

  it("throws instead of sending a payload outside the contract", () => {
    const window = target();
    const bad = "data" as unknown as EventPayload<"session:locked">;
    expect(() => {
      createEventEmitter(() => window).emit("session:locked", bad);
    }).toThrow();
    expect(window.send).not.toHaveBeenCalled();
  });
});
