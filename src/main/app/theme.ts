/**
 * The window's background before the page paints, so opening the app in
 * dark mode never flashes white: `--background` from DESIGN.md (brand-50
 * in light mode, brand-950 in dark mode).
 */
export const WINDOW_BACKGROUND = {
  light: "#FFFFFF",
  dark: "#0A0908",
} as const;

/** The window background for `nativeTheme.shouldUseDarkColors`. */
export function windowBackground(shouldUseDarkColors: boolean): string {
  return shouldUseDarkColors ? WINDOW_BACKGROUND.dark : WINDOW_BACKGROUND.light;
}
