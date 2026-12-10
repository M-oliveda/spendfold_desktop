import { describe, expect, it, vi } from "vitest";

import {
  denyAllPermissions,
  EXTERNAL_URL_PREFIX,
  hardenWebContents,
  isAllowedExternalUrl,
  isAllowedNavigation,
  originOf,
} from "./security.ts";

import type { ILogger } from "../lib/logger.ts";
import type {
  ICancellableEvent,
  IHardenableContents,
  INavigationEvent,
  IPermissionSession,
} from "./security.ts";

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

describe("isAllowedExternalUrl", () => {
  it.each([
    [EXTERNAL_URL_PREFIX],
    [`${EXTERNAL_URL_PREFIX}/releases`],
    [`${EXTERNAL_URL_PREFIX}/releases/tag/v1.0.0`],
    [`${EXTERNAL_URL_PREFIX}/issues?q=bug#top`],
  ])("allows %s", (url) => {
    expect(isAllowedExternalUrl(url)).toBe(true);
  });

  it.each([
    ["http://github.com/M-oliveda/spendfold_desktop"],
    ["https://github.com/M-oliveda/spendfold_desktop-fake"],
    ["https://github.com/M-oliveda"],
    ["https://github.com.evil.example/M-oliveda/spendfold_desktop"],
    ["https://user:pass@github.com/M-oliveda/spendfold_desktop"],
    ["javascript:alert(1)"],
    ["file:///etc/passwd"],
    ["not a url"],
  ])("refuses %s", (url) => {
    expect(isAllowedExternalUrl(url)).toBe(false);
  });
});

describe("originOf", () => {
  it.each([
    ["app://spendfold/index.html", "app://spendfold"],
    ["http://localhost:5173/x", "http://localhost:5173"],
    ["javascript:alert(1)", undefined],
    ["about:blank", undefined],
    ["::", undefined],
  ])("%s → %s", (url, expected) => {
    expect(originOf(url)).toBe(expected);
  });
});

describe("isAllowedNavigation", () => {
  const origins = new Set(["app://spendfold", "http://localhost:5173"]);

  it.each([
    ["app://spendfold/index.html#/expenses", true],
    ["http://localhost:5173/", true],
    ["http://localhost:5174/", false],
    ["https://example.com/", false],
    ["app://other/index.html", false],
    ["::", false],
  ])("%s → %s", (url, expected) => {
    expect(isAllowedNavigation(url, origins)).toBe(expected);
  });
});

interface IFakeContents extends IHardenableContents {
  readonly listeners: Map<string, (event: never) => void>;
  windowOpen?: (details: { url: string }) => { action: "deny" };
}

function fakeContents(): IFakeContents {
  const listeners = new Map<string, (event: never) => void>();
  const contents: IFakeContents = {
    listeners,
    on: (event: string, listener: (event: never) => void) => {
      listeners.set(event, listener);
    },
    setWindowOpenHandler: (handler) => {
      contents.windowOpen = handler;
    },
  };
  return contents;
}

function navigation(url: string): INavigationEvent {
  return { url, preventDefault: vi.fn<() => void>() };
}

describe("hardenWebContents", () => {
  function setup(): {
    contents: IFakeContents;
    openExternal: ReturnType<typeof vi.fn>;
    logger: ILogger;
  } {
    const contents = fakeContents();
    const openExternal = vi.fn(() => Promise.resolve());
    const logger = fakeLogger();
    hardenWebContents(contents, {
      trustedOrigins: new Set(["app://spendfold"]),
      openExternal,
      logger,
    });
    return { contents, openExternal, logger };
  }

  function fire(
    contents: IFakeContents,
    name: string,
    event: INavigationEvent | ICancellableEvent
  ): void {
    const listener = contents.listeners.get(name) as
      ((event: INavigationEvent | ICancellableEvent) => void) | undefined;
    listener?.(event);
  }

  it.each([["will-navigate"], ["will-redirect"]])(
    "%s: lets in-app navigation through",
    (name) => {
      const { contents, openExternal } = setup();
      const event = navigation("app://spendfold/index.html#/families");
      fire(contents, name, event);
      expect(event.preventDefault).not.toHaveBeenCalled();
      expect(openExternal).not.toHaveBeenCalled();
    }
  );

  it.each([["will-navigate"], ["will-redirect"]])(
    "%s: cancels other navigation and never opens it",
    (name) => {
      const { contents, openExternal, logger } = setup();
      const event = navigation("https://evil.example/?token=secret");
      fire(contents, name, event);
      expect(event.preventDefault).toHaveBeenCalledOnce();
      expect(openExternal).not.toHaveBeenCalled();
      expect(JSON.stringify(vi.mocked(logger.warn).mock.calls)).not.toContain(
        "secret"
      );
    }
  );

  it("opens an allow-listed link in the browser instead of navigating", () => {
    const { contents, openExternal } = setup();
    const event = navigation(`${EXTERNAL_URL_PREFIX}/releases`);
    fire(contents, "will-navigate", event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(openExternal).toHaveBeenCalledWith(
      `${EXTERNAL_URL_PREFIX}/releases`
    );
  });

  it("denies every popup, opening only allow-listed links outside", () => {
    const { contents, openExternal } = setup();
    expect(
      contents.windowOpen?.({ url: "https://evil.example" })
    ).toStrictEqual({ action: "deny" });
    expect(contents.windowOpen?.({ url: EXTERNAL_URL_PREFIX })).toStrictEqual({
      action: "deny",
    });
    expect(openExternal).toHaveBeenCalledExactlyOnceWith(EXTERNAL_URL_PREFIX);
  });

  it("logs when the browser cannot open a link", async () => {
    const contents = fakeContents();
    const logger = fakeLogger();
    const failure = new Error("no handler");
    hardenWebContents(contents, {
      trustedOrigins: new Set(),
      openExternal: () => Promise.reject(failure),
      logger,
    });
    contents.windowOpen?.({ url: EXTERNAL_URL_PREFIX });
    await vi.waitFor(() => {
      expect(logger.warn).toHaveBeenCalledWith(
        "could not open a link in the browser",
        { error: failure }
      );
    });
  });

  it("blocks <webview>", () => {
    const { contents, logger } = setup();
    const event = { preventDefault: vi.fn() };
    fire(contents, "will-attach-webview", event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(logger.warn).toHaveBeenCalledWith("blocked a webview");
  });
});

describe("denyAllPermissions", () => {
  it("denies requests and checks", () => {
    let request:
      | Parameters<IPermissionSession["setPermissionRequestHandler"]>[0]
      | undefined;
    let check: (() => boolean) | undefined;
    const logger = fakeLogger();
    denyAllPermissions(
      {
        setPermissionRequestHandler: (handler) => {
          request = handler;
        },
        setPermissionCheckHandler: (handler) => {
          check = handler;
        },
      },
      logger
    );

    const callback = vi.fn();
    request?.({}, "media", callback);
    expect(callback).toHaveBeenCalledWith(false);
    expect(logger.warn).toHaveBeenCalledWith("denied a permission request", {
      permission: "media",
    });
    expect(check?.()).toBe(false);
  });
});
