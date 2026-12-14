import { describe, expect, it, vi } from "vitest";

import { ERROR_CODES } from "../../shared/errors.ts";
import { AppError } from "../lib/app-error.ts";
import { fakeClock } from "../test/accounts.ts";
import { createAutoLock } from "./auto-lock.ts";
import { createLoginThrottle, delaySeconds } from "./login-throttle.ts";
import { lockOnPowerEvents } from "./power-events.ts";
import { createSessionStore } from "./session-store.ts";

import type { ITimers } from "./auto-lock.ts";
import type { IStoreHandle } from "./session-store.ts";

const USER = {
  id: 7,
  username: "ana",
  displayName: "Ana",
  role: "EDITOR",
  mustChangePassword: false,
} as const;

function fakeHandle(): IStoreHandle & { close: () => void } {
  return {
    db: { marker: "db" } as unknown as IStoreHandle["db"],
    close: vi.fn<() => void>(),
  };
}

describe("createSessionStore", () => {
  it("starts locked and refuses the database and key", () => {
    const store = createSessionStore({ onLock: vi.fn() });
    expect(store.current()).toBeNull();
    expect(store.user()).toBeUndefined();
    expect(() => store.db()).toThrow(
      expect.objectContaining({ code: ERROR_CODES.SESSION_LOCKED })
    );
    expect(() => store.dataKey()).toThrow(AppError);
    expect(() => {
      store.update({ role: "ADMIN" });
    }).toThrow(AppError);
  });

  it("holds the session, then closes the database and wipes the key on lock", () => {
    const onLock = vi.fn();
    const store = createSessionStore({ onLock });
    const handle = fakeHandle();
    const dek = Buffer.alloc(32, 5);
    store.begin(USER, handle, dek);
    expect(store.current()).toStrictEqual({
      userId: 7,
      role: "EDITOR",
      mustChangePassword: false,
    });
    expect(store.db()).toBe(handle.db);
    expect(store.dataKey()).toBe(dek);
    store.update({ role: "ADMIN", mustChangePassword: true });
    expect(store.user()).toMatchObject({
      role: "ADMIN",
      mustChangePassword: true,
    });

    store.lock("idle");
    expect(handle.close).toHaveBeenCalledOnce();
    expect(dek.every((byte) => byte === 0)).toBe(true);
    expect(onLock).toHaveBeenCalledWith("idle");
    store.lock("manual");
    expect(onLock).toHaveBeenCalledOnce();
  });

  it("closes quietly when the app quits", () => {
    const onLock = vi.fn();
    const store = createSessionStore({ onLock });
    const handle = fakeHandle();
    const dek = Buffer.alloc(32, 3);
    store.begin(USER, handle, dek);
    store.close();
    store.close();
    expect(handle.close).toHaveBeenCalledOnce();
    expect(dek.every((byte) => byte === 0)).toBe(true);
    expect(store.current()).toBeNull();
    expect(onLock).not.toHaveBeenCalled();
  });

  it("ends a previous session quietly when a new one begins", () => {
    const onLock = vi.fn();
    const store = createSessionStore({ onLock });
    const first = fakeHandle();
    store.begin(USER, first, Buffer.alloc(32, 1));
    store.begin({ ...USER, id: 8 }, fakeHandle(), Buffer.alloc(32, 2));
    expect(first.close).toHaveBeenCalledOnce();
    expect(onLock).not.toHaveBeenCalled();
    expect(store.current()?.userId).toBe(8);
  });
});

describe("login throttle", () => {
  it("doubles the delay up to 30 seconds", () => {
    expect([0, 1, 2, 3, 5, 6, 10].map(delaySeconds)).toStrictEqual([
      0, 1, 2, 4, 16, 30, 30,
    ]);
  });

  it("counts only credential failures and resets on success", async () => {
    const clock = fakeClock();
    const throttle = createLoginThrottle(clock);
    const bad = (): Promise<never> =>
      Promise.reject(new AppError("AUTH_INVALID_CREDENTIALS"));
    await expect(throttle.attempt(bad)).rejects.toThrow(AppError);
    await expect(throttle.attempt(bad)).rejects.toMatchObject({
      code: ERROR_CODES.AUTH_THROTTLED,
      params: { retryAfterSeconds: 1 },
    });
    clock.advance(1000);
    await expect(throttle.attempt(bad)).rejects.toThrow(AppError);
    clock.advance(500);
    await expect(throttle.attempt(bad)).rejects.toMatchObject({
      params: { retryAfterSeconds: 2 },
    });
    clock.advance(1500);
    // Other errors do not count.
    await expect(
      throttle.attempt(() => Promise.reject(new Error("disk")))
    ).rejects.toThrow("disk");
    await expect(
      throttle.attempt(() => Promise.reject(new AppError("FORBIDDEN")))
    ).rejects.toThrow(AppError);
    await expect(throttle.attempt(() => Promise.resolve(1))).resolves.toBe(1);
    await expect(throttle.attempt(bad)).rejects.toThrow(AppError);
    await expect(throttle.attempt(bad)).rejects.toMatchObject({
      params: { retryAfterSeconds: 1 },
    });
  });

  it("refuses a second attempt while one is running", async () => {
    const throttle = createLoginThrottle(fakeClock());
    let finish: (value: string) => void = () => undefined;
    const first = throttle.attempt(
      () =>
        new Promise<string>((resolve) => {
          finish = resolve;
        })
    );
    await expect(
      throttle.attempt(() => Promise.resolve("x"))
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_THROTTLED });
    finish("done");
    await expect(first).resolves.toBe("done");
  });
});

describe("auto-lock", () => {
  function fakeTimers(): ITimers & {
    pending: Map<number, () => void>;
    delays: number[];
    fire: () => void;
  } {
    const pending = new Map<number, () => void>();
    const delays: number[] = [];
    let next = 0;
    return {
      pending,
      delays,
      setTimeout: (callback, ms) => {
        next += 1;
        pending.set(next, callback);
        delays.push(ms);
        return next;
      },
      clearTimeout: (handle) => {
        pending.delete(handle as number);
      },
      fire: () => {
        for (const callback of [...pending.values()]) {
          callback();
        }
      },
    };
  }

  it("locks after the configured minutes without activity", () => {
    const timers = fakeTimers();
    const onIdle = vi.fn();
    const autoLock = createAutoLock({ timers, minutes: () => 15, onIdle });
    autoLock.start();
    expect(timers.delays).toStrictEqual([900_000]);
    autoLock.touch();
    expect(timers.pending.size).toBe(1);
    expect(timers.delays).toHaveLength(2);
    timers.fire();
    expect(onIdle).toHaveBeenCalledOnce();
    // After it fired, activity does not restart it.
    autoLock.touch();
    expect(timers.delays).toHaveLength(2);
  });

  it("does nothing when off, and stops on lock", () => {
    const timers = fakeTimers();
    const onIdle = vi.fn();
    let minutes: number | null = null;
    const autoLock = createAutoLock({ timers, minutes: () => minutes, onIdle });
    autoLock.start();
    autoLock.touch();
    expect(timers.delays).toHaveLength(0);
    minutes = 1;
    autoLock.start();
    autoLock.stop();
    autoLock.stop();
    expect(timers.pending.size).toBe(0);
    autoLock.touch();
    expect(timers.delays).toHaveLength(1);
  });
});

describe("lockOnPowerEvents", () => {
  it("locks on sleep and on screen lock", () => {
    const listeners = new Map<string, () => void>();
    const lock = vi.fn();
    lockOnPowerEvents(
      {
        on: (event: string, listener: () => void) => {
          listeners.set(event, listener);
        },
      },
      lock
    );
    listeners.get("suspend")?.();
    listeners.get("lock-screen")?.();
    expect(lock).toHaveBeenCalledTimes(2);
  });
});
