import { REPOSITORY_URL } from "../../shared/links.ts";

import type { ILogger } from "../lib/logger.ts";

/**
 * The only pages Spendfold opens in the system browser (MASTERPLAN 4.1): the
 * project's repository, its releases and its issues. Everything else is
 * refused.
 */
export const EXTERNAL_URL_PREFIX = REPOSITORY_URL;

/** Tells whether `url` may be opened in the system browser. */
export function isAllowedExternalUrl(url: string): boolean {
  if (!URL.canParse(url)) {
    return false;
  }
  const parsed = new URL(url);
  if (parsed.username !== "" || parsed.password !== "") {
    return false;
  }
  const normalized = `${parsed.origin}${parsed.pathname}`;
  return (
    normalized === EXTERNAL_URL_PREFIX ||
    normalized.startsWith(`${EXTERNAL_URL_PREFIX}/`)
  );
}

/**
 * The origin of `url` as Chromium sees it. Node's `URL` reports `"null"` for
 * schemes it does not know, such as `app:`, which Electron registers as a
 * standard scheme, so the origin is rebuilt from the protocol and host.
 */
export function originOf(url: string): string | undefined {
  if (!URL.canParse(url)) {
    return undefined;
  }
  const parsed = new URL(url);
  if (parsed.origin !== "null") {
    return parsed.origin;
  }
  return parsed.host === "" ? undefined : `${parsed.protocol}//${parsed.host}`;
}

/**
 * Tells whether the window may navigate to `url`: only within the app's own
 * origin, or the dev server's in an unpackaged app.
 */
export function isAllowedNavigation(
  url: string,
  trustedOrigins: ReadonlySet<string>
): boolean {
  const origin = originOf(url);
  return origin !== undefined && trustedOrigins.has(origin);
}

/** An Electron event that can be cancelled. */
export interface ICancellableEvent {
  preventDefault: () => void;
}

/** A navigation event; Electron puts the target on the event itself. */
export interface INavigationEvent extends ICancellableEvent {
  readonly url: string;
}

/** The part of Electron's `WebContents` that {@link hardenWebContents} uses. */
export interface IHardenableContents {
  // One signature per event, as Electron declares them, so a real
  // `WebContents` is assignable.
  on: ((
    event: "will-navigate",
    listener: (event: INavigationEvent) => void
  ) => unknown) &
    ((
      event: "will-redirect",
      listener: (event: INavigationEvent) => void
    ) => unknown) &
    ((
      event: "will-attach-webview",
      listener: (event: ICancellableEvent) => void
    ) => unknown);
  setWindowOpenHandler: (
    handler: (details: { readonly url: string }) => { action: "deny" }
  ) => void;
}

/** What {@link hardenWebContents} needs. */
export interface IHardenOptions {
  /** `app://spendfold`, plus the dev server's origin when unpackaged. */
  readonly trustedOrigins: ReadonlySet<string>;
  /** `shell.openExternal`. */
  readonly openExternal: (url: string) => Promise<void>;
  readonly logger: ILogger;
}

/**
 * Locks one `WebContents` down (MASTERPLAN 4.1, Electron security checklist
 * items 13 and 14): navigation and redirects outside the app are cancelled,
 * every popup is denied, and `<webview>` cannot be attached. An allow-listed
 * link, whether it opens a popup or navigates, goes to the system browser
 * instead. Call it from `app.on("web-contents-created")`, so it covers every
 * window, including ones a future feature creates.
 */
export function hardenWebContents(
  contents: IHardenableContents,
  options: IHardenOptions
): void {
  const openOutside = (url: string): void => {
    if (!isAllowedExternalUrl(url)) {
      // The URL is not logged: a crafted link could carry data.
      options.logger.warn("blocked a link outside the allow-list");
      return;
    }
    options.openExternal(url).catch((error: unknown) => {
      options.logger.warn("could not open a link in the browser", { error });
    });
  };

  const guardNavigation = (event: INavigationEvent): void => {
    if (isAllowedNavigation(event.url, options.trustedOrigins)) {
      return;
    }
    event.preventDefault();
    openOutside(event.url);
  };

  contents.on("will-navigate", guardNavigation);
  contents.on("will-redirect", guardNavigation);
  contents.on("will-attach-webview", (event) => {
    event.preventDefault();
    options.logger.warn("blocked a webview");
  });
  contents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
}

/** The part of Electron's `Session` that {@link denyAllPermissions} uses. */
export interface IPermissionSession {
  setPermissionRequestHandler: (
    handler: (
      contents: unknown,
      permission: string,
      callback: (granted: boolean) => void
    ) => void
  ) => void;
  setPermissionCheckHandler: (handler: () => boolean) => void;
}

/**
 * Denies every permission request and check (MASTERPLAN 4.1): no camera,
 * microphone, notifications, geolocation or anything else from web content.
 * Electron asks for both handlers to be set:
 * https://github.com/electron/electron/blob/v45.2.3/docs/api/session.md
 */
export function denyAllPermissions(
  session: IPermissionSession,
  logger: ILogger
): void {
  session.setPermissionRequestHandler((_contents, permission, callback) => {
    logger.warn("denied a permission request", { permission });
    callback(false);
  });
  session.setPermissionCheckHandler(() => false);
}
