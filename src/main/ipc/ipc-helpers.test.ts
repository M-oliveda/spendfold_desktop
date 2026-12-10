import { describe, expect, it, vi } from "vitest";

import { LOCKED_SESSION } from "../session/session-reader.ts";
import { createEventEmitter } from "./events.ts";
import { APP_ORIGIN, createSenderGuard, devOriginOf } from "./sender-guard.ts";

import type { EventPayload } from "../../shared/ipc/contract.ts";
import type { IEventTarget } from "./events.ts";

describe("createSenderGuard", () => {
  const mainFrame = { origin: APP_ORIGIN };

  it("trusts the main window's top frame on app://spendfold", () => {
    const guard = createSenderGuard({
      getMainFrame: () => mainFrame,
      devOrigin: undefined,
    });
    expect(guard(mainFrame)).toBe(true);
  });

  it("rejects a null frame, another frame, or no window yet", () => {
    const guard = createSenderGuard({
      getMainFrame: () => mainFrame,
      devOrigin: undefined,
    });
    expect(guard(null)).toBe(false);
    expect(guard({ origin: APP_ORIGIN })).toBe(false);
    expect(
      createSenderGuard({
        getMainFrame: () => undefined,
        devOrigin: undefined,
      })(mainFrame)
    ).toBe(false);
  });

  it("rejects the main frame after it navigated to another origin", () => {
    const frame = { origin: "https://evil.example" };
    const guard = createSenderGuard({
      getMainFrame: () => frame,
      devOrigin: undefined,
    });
    expect(guard(frame)).toBe(false);
  });

  it("trusts the dev server origin only when one is given", () => {
    const frame = { origin: "http://localhost:5173" };
    const withDev = createSenderGuard({
      getMainFrame: () => frame,
      devOrigin: "http://localhost:5173",
    });
    const packaged = createSenderGuard({
      getMainFrame: () => frame,
      devOrigin: undefined,
    });
    expect(withDev(frame)).toBe(true);
    expect(packaged(frame)).toBe(false);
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
    createEventEmitter(() => window).emit("session:locked", undefined);
    expect(window.send).toHaveBeenCalledWith("session:locked", undefined);
  });

  it("drops events when there is no window or it is closed", () => {
    const closed = target(true);
    createEventEmitter(() => undefined).emit("session:locked", undefined);
    createEventEmitter(() => closed).emit("session:locked", undefined);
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

describe("LOCKED_SESSION", () => {
  it("is always locked", () => {
    expect(LOCKED_SESSION.current()).toBeNull();
  });
});
