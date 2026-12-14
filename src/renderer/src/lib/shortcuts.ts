import type { AppInfo } from "@shared/schemas/app.ts";

/**
 * Shows a `CmdOrCtrl+<key>` shortcut the way the OS writes it: `⌘K` on
 * macOS, `Ctrl+K` elsewhere. The native menu owns the shortcuts; this only
 * labels them in the page.
 */
export function formatShortcut(
  key: string,
  platform: AppInfo["platform"]
): string {
  const upper = key.toUpperCase();
  return platform === "darwin" ? `⌘${upper}` : `Ctrl+${upper}`;
}
