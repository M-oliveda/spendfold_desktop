import { APP_HOST, APP_SCHEME } from "../app/app-protocol.ts";

/** The part of Electron's `WebFrameMain` the guard reads. */
export interface ISenderFrame {
  readonly origin: string;
}

/** The origin every trusted call comes from: `app://spendfold`. */
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

/** What {@link createSenderGuard} needs. */
export interface ISenderGuardOptions {
  /** The main window's top frame, or `undefined` before it exists. */
  readonly getMainFrame: () => ISenderFrame | undefined;
  /**
   * The Vite dev server's origin. Pass it only for an unpackaged app; a
   * packaged app trusts `app://spendfold` alone.
   */
  readonly devOrigin: string | undefined;
}

/**
 * Builds the IPC sender check (MASTERPLAN 4.2 step 1). A call is trusted only
 * when it comes from the main window's top frame (not a subframe, another
 * window or a frame that is gone) and that frame's origin is the app's. The
 * origin is compared, not the URL, as Electron's security checklist advises:
 * https://github.com/electron/electron/blob/v45.2.3/docs/tutorial/security.md
 */
export function createSenderGuard(
  options: ISenderGuardOptions
): (frame: ISenderFrame | null) => boolean {
  const trustedOrigins = new Set([APP_ORIGIN]);
  if (options.devOrigin !== undefined) {
    trustedOrigins.add(options.devOrigin);
  }
  return (frame) =>
    frame !== null &&
    frame === options.getMainFrame() &&
    trustedOrigins.has(frame.origin);
}

/**
 * The origin of the dev server URL, or `undefined` when there is none or it
 * is not an `http(s)` URL.
 */
export function devOriginOf(url: string | undefined): string | undefined {
  if (url === undefined || !URL.canParse(url)) {
    return undefined;
  }
  const parsed = new URL(url);
  return parsed.protocol === "http:" || parsed.protocol === "https:"
    ? parsed.origin
    : undefined;
}
