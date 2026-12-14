import { PREFERENCES_QUERY_KEY } from "./preferences.ts";

import type { Theme, UiPreferences } from "@shared/schemas/preferences.ts";
import type { QueryClient } from "@tanstack/react-query";

/** The OS color scheme, which the `system` theme follows. */
export const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";

/** Whether `theme` shows dark colors, given the OS scheme. */
export function isDarkTheme(theme: Theme, systemDark: boolean): boolean {
  return theme === "dark" || (theme === "system" && systemDark);
}

/**
 * Keeps `.dark` on `<html>` in step with the saved theme (F6): `dark` and
 * `light` are fixed, `system` follows `prefers-color-scheme`. It reads the
 * preferences query, so a change from the header, the palette or the native
 * menu (`preferences:changed`) applies at once.
 *
 * Main also sets `nativeTheme.themeSource` for native menus and dialogs.
 * Electron's docs say that switches `prefers-color-scheme` too, but on
 * Electron 45.7.0 under Linux (Xvfb) the page's media query stayed light
 * (Phase 4), so the page decides from the saved theme itself.
 *
 * @returns The function that stops following.
 */
export function syncThemeClass(
  queryClient: QueryClient,
  root: HTMLElement = document.documentElement
): () => void {
  const media = window.matchMedia(DARK_SCHEME_QUERY);
  const apply = (): void => {
    const theme =
      queryClient.getQueryData<UiPreferences>(PREFERENCES_QUERY_KEY)?.theme ??
      "system";
    root.classList.toggle("dark", isDarkTheme(theme, media.matches));
  };
  apply();
  media.addEventListener("change", apply);
  const unsubscribe = queryClient.getQueryCache().subscribe(apply);
  return () => {
    media.removeEventListener("change", apply);
    unsubscribe();
  };
}
