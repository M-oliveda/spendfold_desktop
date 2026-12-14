import type { ICancellableEvent } from "./security.ts";

/** The part of Electron's `WebContents` the guard listens to. */
export interface IUnloadContents {
  on: (
    event: "will-prevent-unload",
    listener: (event: ICancellableEvent) => void
  ) => unknown;
}

/**
 * Asks before closing or reloading a page with unsaved changes (MASTERPLAN
 * 4.6). The page's `beforeunload` handler cancels the unload only while a
 * form is dirty; Electron then emits `will-prevent-unload` instead of
 * showing anything, so main asks with a native dialog. Calling
 * `preventDefault()` here lets the unload go ahead.
 * https://github.com/electron/electron/blob/v45.2.3/docs/api/web-contents.md#event-will-prevent-unload
 *
 * @param confirmLeave - Shows the dialog; `true` means leave and discard.
 */
export function guardUnload(
  contents: IUnloadContents,
  confirmLeave: () => boolean
): void {
  contents.on("will-prevent-unload", (event) => {
    if (confirmLeave()) {
      event.preventDefault();
    }
  });
}
