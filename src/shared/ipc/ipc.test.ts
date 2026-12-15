import { describe, expect, expectTypeOf, it } from "vitest";

import {
  CONTRACT_CHANNELS,
  eventMethodName,
  IPC_CHANNELS,
  IPC_EVENTS,
  PRINT_VIEW_CHANNELS,
  splitChannel,
} from "./channels.ts";
import { ipcContract, ipcEvents } from "./contract.ts";
import { fail, ok } from "./envelope.ts";

import type { AppInfo } from "../schemas/app.ts";
import type { SpendfoldApi } from "./api.ts";
import type { Result } from "./envelope.ts";

describe("IPC contract", () => {
  it("declares exactly the channels in channels.ts", () => {
    expect(Object.keys(ipcContract).sort()).toStrictEqual(
      [...CONTRACT_CHANNELS].sort()
    );
  });

  it("gives only the print window's channels the print sender", () => {
    for (const channel of PRINT_VIEW_CHANNELS) {
      expect(ipcContract[channel]).toHaveProperty("sender", "print");
    }
    for (const channel of IPC_CHANNELS) {
      expect(ipcContract[channel]).not.toHaveProperty("sender");
    }
  });

  it("declares exactly the events in channels.ts", () => {
    expect(Object.keys(ipcEvents).sort()).toStrictEqual([...IPC_EVENTS].sort());
  });

  it("uses well-formed, unique names", () => {
    const names = [...CONTRACT_CHANNELS, ...IPC_EVENTS];
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^[a-z]+:[a-z][A-Za-z]*$/u);
    }
  });

  it("gives every channel an access level", () => {
    for (const channel of CONTRACT_CHANNELS) {
      expect(["PUBLIC", "VIEWER", "EDITOR", "ADMIN"]).toContain(
        ipcContract[channel].access
      );
    }
  });

  it("derives the preload API type from the contract", () => {
    expectTypeOf<SpendfoldApi["app"]["getInfo"]>().toEqualTypeOf<
      () => Promise<Result<AppInfo>>
    >();
    expectTypeOf<
      Parameters<SpendfoldApi["log"]["write"]>[0]["level"]
    >().toEqualTypeOf<"error" | "warn" | "info" | "debug">();
    expectTypeOf<
      Parameters<SpendfoldApi["on"]["sessionLocked"]>[0]
    >().toEqualTypeOf<
      (payload: { reason: "manual" | "idle" | "power" | "import" }) => void
    >();
    expectTypeOf<SpendfoldApi["auth"]["lock"]>().toEqualTypeOf<
      () => Promise<Result<null>>
    >();
  });
});

describe("splitChannel", () => {
  it("splits a name into namespace and method", () => {
    expect(splitChannel("app:getInfo")).toStrictEqual({
      namespace: "app",
      method: "getInfo",
    });
  });

  it.each([["app"], ["app:"], [":getInfo"], ["a:b:c"], [""]])(
    "throws on the malformed name %j",
    (name) => {
      expect(() => splitChannel(name)).toThrow(`Malformed IPC name: ${name}`);
    }
  );
});

describe("eventMethodName", () => {
  it("turns an event name into its listener name", () => {
    expect(eventMethodName("session:locked")).toBe("sessionLocked");
    expect(eventMethodName("update:available")).toBe("updateAvailable");
  });
});

describe("envelope", () => {
  it("wraps successes and failures", () => {
    expect(ok(1)).toStrictEqual({ ok: true, data: 1 });
    expect(fail({ code: "SPF-3001" })).toStrictEqual({
      ok: false,
      error: { code: "SPF-3001" },
    });
  });
});
