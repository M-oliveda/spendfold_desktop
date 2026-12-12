import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CONTENT_SECURITY_POLICY } from "./app-protocol.ts";
import { createDevContentSecurityPolicy } from "./dev-csp.ts";
import {
  logProcessFailures,
  QUIT_SIGNALS,
  quitOnSignals,
} from "./process-events.ts";
import { claimSingleInstance, focusWindow } from "./single-instance.ts";
import {
  restoreWindowState,
  SAVE_DELAY_MS,
  trackWindowState,
} from "./window-state.ts";

import type { ILogger } from "../lib/logger.ts";
import type {
  IAppProcessEvents,
  IProcessEvents,
  QuitSignal,
} from "./process-events.ts";
import type { IFocusableWindow } from "./single-instance.ts";
import type { IRect, ITrackedWindow } from "./window-state.ts";

function fakeLogger(): ILogger {
  const logger: ILogger = {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    child: () => logger,
  };
  return logger;
}

describe("claimSingleInstance", () => {
  it("keeps the first instance and focuses it on a second launch", () => {
    let secondInstance: (() => void) | undefined;
    const app = {
      requestSingleInstanceLock: () => true,
      on: vi.fn((_event: "second-instance", listener: () => void) => {
        secondInstance = listener;
      }),
      quit: vi.fn(),
    };
    const onSecond = vi.fn();

    expect(claimSingleInstance(app, onSecond)).toBe(true);
    secondInstance?.();

    expect(onSecond).toHaveBeenCalledOnce();
    expect(app.quit).not.toHaveBeenCalled();
  });

  it("quits a second instance at once", () => {
    const app = {
      requestSingleInstanceLock: () => false,
      on: vi.fn(),
      quit: vi.fn(),
    };
    expect(claimSingleInstance(app, vi.fn())).toBe(false);
    expect(app.quit).toHaveBeenCalledOnce();
    expect(app.on).not.toHaveBeenCalled();
  });
});

describe("focusWindow", () => {
  function window(minimized: boolean, destroyed = false): IFocusableWindow {
    return {
      isDestroyed: () => destroyed,
      isMinimized: () => minimized,
      restore: vi.fn(),
      show: vi.fn(),
      focus: vi.fn(),
    };
  }

  it("restores a minimized window, then shows and focuses it", () => {
    const target = window(true);
    focusWindow(target);
    expect(target.restore).toHaveBeenCalledOnce();
    expect(target.show).toHaveBeenCalledOnce();
    expect(target.focus).toHaveBeenCalledOnce();
  });

  it("does not restore a window that is not minimized", () => {
    const target = window(false);
    focusWindow(target);
    expect(target.restore).not.toHaveBeenCalled();
    expect(target.focus).toHaveBeenCalledOnce();
  });

  it("does nothing without a live window", () => {
    const destroyed = window(true, true);
    focusWindow(undefined);
    focusWindow(destroyed);
    expect(destroyed.focus).not.toHaveBeenCalled();
  });
});

describe("restoreWindowState", () => {
  const minimum = { width: 1024, height: 700 };
  const main: IRect = { x: 0, y: 25, width: 1920, height: 1055 };
  const left: IRect = { x: -1280, y: 0, width: 1280, height: 1024 };

  it("opens at the default size when nothing was saved", () => {
    expect(restoreWindowState(undefined, [main], minimum)).toStrictEqual({
      bounds: undefined,
      maximized: false,
    });
  });

  it("restores bounds that fit a display", () => {
    const saved = {
      x: 100,
      y: 100,
      width: 1200,
      height: 800,
      maximized: false,
    };
    expect(restoreWindowState(saved, [main], minimum)).toStrictEqual({
      bounds: { x: 100, y: 100, width: 1200, height: 800 },
      maximized: false,
    });
  });

  it("uses a second display when the window was there", () => {
    const saved = {
      x: -1200,
      y: 50,
      width: 1100,
      height: 800,
      maximized: true,
    };
    expect(restoreWindowState(saved, [main, left], minimum)).toStrictEqual({
      bounds: { x: -1200, y: 50, width: 1100, height: 800 },
      maximized: true,
    });
  });

  it("falls back to the default when its display is gone, keeping maximized", () => {
    const saved = {
      x: -1200,
      y: 50,
      width: 1100,
      height: 800,
      maximized: true,
    };
    expect(restoreWindowState(saved, [main], minimum)).toStrictEqual({
      bounds: undefined,
      maximized: true,
    });
  });

  it("ignores a window with less than 100 px on screen", () => {
    const saved = {
      x: 1850,
      y: 100,
      width: 1200,
      height: 800,
      maximized: false,
    };
    expect(restoreWindowState(saved, [main], minimum).bounds).toBeUndefined();
  });

  it("shrinks to the work area and pulls the window inside it", () => {
    const saved = {
      x: 1500,
      y: 900,
      width: 2500,
      height: 1400,
      maximized: false,
    };
    expect(restoreWindowState(saved, [main], minimum).bounds).toStrictEqual({
      x: 0,
      y: 25,
      width: 1920,
      height: 1055,
    });
  });

  it("never goes below the minimum, even on a small display", () => {
    const small: IRect = { x: 0, y: 0, width: 900, height: 600 };
    const saved = { x: 10, y: 10, width: 800, height: 500, maximized: false };
    expect(restoreWindowState(saved, [small], minimum).bounds).toStrictEqual({
      x: 0,
      y: 0,
      width: 1024,
      height: 700,
    });
  });
});

describe("trackWindowState", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function trackedWindow(): ITrackedWindow & {
    emit: (event: string) => void;
    bounds: IRect;
    maximized: boolean;
  } {
    const listeners = new Map<string, () => void>();
    const window = {
      bounds: { x: 10.4, y: 20.6, width: 1100, height: 750 },
      maximized: false,
      on: ((event: string, listener: () => void) => {
        listeners.set(event, listener);
      }) as ITrackedWindow["on"],
      getNormalBounds: () => window.bounds,
      isMaximized: () => window.maximized,
      emit: (event: string) => listeners.get(event)?.(),
    };
    return window;
  }

  it("saves once the window stops moving or resizing", () => {
    const window = trackedWindow();
    const save = vi.fn();
    trackWindowState(window, save);

    window.emit("move");
    vi.advanceTimersByTime(SAVE_DELAY_MS - 1);
    window.emit("resize");
    vi.advanceTimersByTime(SAVE_DELAY_MS - 1);
    expect(save).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(save).toHaveBeenCalledExactlyOnceWith({
      x: 10,
      y: 21,
      width: 1100,
      height: 750,
      maximized: false,
    });
  });

  it("saves at once on close and cancels a pending save", () => {
    const window = trackedWindow();
    const save = vi.fn();
    trackWindowState(window, save);

    window.emit("resize");
    window.maximized = true;
    window.emit("close");
    vi.advanceTimersByTime(SAVE_DELAY_MS * 2);

    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]?.[0]).toMatchObject({ maximized: true });
  });
});

describe("logProcessFailures", () => {
  function emitters(): {
    processEvents: IProcessEvents;
    appEvents: IAppProcessEvents;
    emit: (event: string, ...args: unknown[]) => void;
  } {
    const listeners = new Map<string, (...args: never[]) => void>();
    const on = (event: string, listener: (...args: never[]) => void): void => {
      listeners.set(event, listener);
    };
    return {
      processEvents: { on },
      appEvents: { on },
      emit: (event, ...args) => {
        (
          listeners.get(event) as ((...values: unknown[]) => void) | undefined
        )?.(...args);
      },
    };
  }

  it("logs uncaught errors and rejections", () => {
    const { processEvents, appEvents, emit } = emitters();
    const logger = fakeLogger();
    logProcessFailures(processEvents, appEvents, logger);
    const error = new Error("boom");

    emit("uncaughtException", error);
    emit("unhandledRejection", "reason");

    expect(logger.error).toHaveBeenCalledWith("uncaught exception", { error });
    expect(logger.error).toHaveBeenCalledWith("unhandled rejection", {
      error: "reason",
    });
  });

  it("logs gone processes with their reason and exit code only", () => {
    const { processEvents, appEvents, emit } = emitters();
    const logger = fakeLogger();
    logProcessFailures(processEvents, appEvents, logger);

    emit(
      "render-process-gone",
      {},
      { url: "app://x" },
      { reason: "crashed", exitCode: 11 }
    );
    emit(
      "child-process-gone",
      {},
      { type: "GPU", reason: "oom", exitCode: 9, name: "x" }
    );

    expect(logger.error).toHaveBeenCalledWith("renderer process gone", {
      reason: "crashed",
      exitCode: 11,
    });
    expect(logger.error).toHaveBeenCalledWith("child process gone", {
      type: "GPU",
      reason: "oom",
      exitCode: 9,
    });
  });
});

describe("quitOnSignals", () => {
  it("quits once through the app on each quit signal", () => {
    const listeners = new Map<string, () => void>();
    const once = vi.fn((signal: QuitSignal, listener: () => void) => {
      listeners.set(signal, listener);
    });
    const quit = vi.fn();
    const logger = fakeLogger();
    quitOnSignals({ once }, quit, logger);

    expect([...listeners.keys()]).toEqual([...QUIT_SIGNALS]);
    listeners.get("SIGTERM")?.();

    expect(quit).toHaveBeenCalledOnce();
    expect(logger.info).toHaveBeenCalledWith("quit signal received", {
      signal: "SIGTERM",
    });
  });
});

describe("createDevContentSecurityPolicy", () => {
  const nonce = "abcdefghijklmnopqrstuvwx";

  it("adds the nonce to scripts and styles and allows the dev socket", () => {
    const policy = createDevContentSecurityPolicy(nonce);
    expect(policy).toContain(`script-src 'self' 'nonce-${nonce}'`);
    expect(policy).toContain(`style-src 'self' 'nonce-${nonce}'`);
    expect(policy).toContain("connect-src 'self'");
  });

  it("keeps every other production directive and adds no unsafe source", () => {
    const policy = createDevContentSecurityPolicy(nonce);
    expect(policy).not.toContain("unsafe");
    for (const directive of CONTENT_SECURITY_POLICY.split("; ")) {
      if (!/^(script-src|style-src|connect-src) /u.test(directive)) {
        expect(policy).toContain(directive);
      }
    }
  });

  it.each([["short"], ["has space and more chars"], ["a';script-src *;b=="]])(
    "refuses the nonce %j",
    (bad) => {
      expect(() => createDevContentSecurityPolicy(bad)).toThrow(
        "The dev CSP nonce must be base64"
      );
    }
  );
});
