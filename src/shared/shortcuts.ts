import type { PLATFORMS } from "./schemas/app.ts";

/** An operating system Spendfold runs on. */
type Platform = (typeof PLATFORMS)[number];

/** The menu a shortcut belongs to, which groups it on the help page. */
export const SHORTCUT_GROUPS = ["file", "view", "help"] as const;

/** A menu of {@link SHORTCUT_GROUPS}. */
export type ShortcutGroup = (typeof SHORTCUT_GROUPS)[number];

/**
 * The app's keyboard shortcuts (MASTERPLAN 4.6, F4). The native menu owns
 * them (Electron accelerators) and the help page lists them, both from this
 * list, so the two never drift. `label` is the menu item's translation key.
 */
export const SHORTCUTS = [
  {
    id: "newExpense",
    group: "file",
    label: "app:menu.newExpense",
    accelerator: "CmdOrCtrl+N",
  },
  {
    id: "print",
    group: "file",
    label: "app:menu.print",
    accelerator: "CmdOrCtrl+P",
  },
  {
    id: "settings",
    group: "file",
    label: "app:menu.settings",
    accelerator: "CmdOrCtrl+,",
  },
  {
    id: "lock",
    group: "file",
    label: "app:menu.lock",
    accelerator: "CmdOrCtrl+L",
  },
  {
    id: "commandPalette",
    group: "view",
    label: "app:menu.commandPalette",
    accelerator: "CmdOrCtrl+K",
  },
  {
    id: "toggleSidebar",
    group: "view",
    label: "app:menu.toggleSidebar",
    accelerator: "CmdOrCtrl+B",
  },
  {
    // The usual help key of each OS: ⌘? on macOS, F1 elsewhere.
    id: "help",
    group: "help",
    label: "app:menu.helpCenter",
    accelerator: { darwin: "Cmd+?", other: "F1" },
  },
] as const satisfies readonly {
  readonly id: string;
  readonly group: ShortcutGroup;
  readonly label: string;
  readonly accelerator:
    string | { readonly darwin: string; readonly other: string };
}[];

/** One of {@link SHORTCUTS}. */
export type Shortcut = (typeof SHORTCUTS)[number];

/** The id of a shortcut. */
export type ShortcutId = Shortcut["id"];

/**
 * Finds a shortcut by id.
 *
 * @throws Error for an unknown id; ids are constants, so this is a
 *   programming error.
 */
export function shortcut(id: ShortcutId): Shortcut {
  const found = SHORTCUTS.find((candidate) => candidate.id === id);
  if (found === undefined) {
    throw new Error(`Unknown shortcut: ${id}`);
  }
  return found;
}

/** The Electron accelerator of a shortcut on `platform`. */
export function acceleratorFor(id: ShortcutId, platform: Platform): string {
  const { accelerator } = shortcut(id);
  if (typeof accelerator === "string") {
    return accelerator;
  }
  return platform === "darwin" ? accelerator.darwin : accelerator.other;
}

/**
 * Writes an accelerator the way the OS shows it: `⌘N` on macOS and
 * `Ctrl+N` elsewhere; keys without a modifier (`F1`) stay as they are.
 */
export function formatAccelerator(
  accelerator: string,
  platform: Platform
): string {
  // A "+" key is written "Plus" in an accelerator, so the last "+" ends
  // the modifiers.
  const plus = accelerator.lastIndexOf("+");
  if (plus === -1) {
    return accelerator;
  }
  const key = accelerator.slice(plus + 1);
  return platform === "darwin"
    ? `⌘${key.toUpperCase()}`
    : `Ctrl+${key.toUpperCase()}`;
}

/** How a shortcut reads on `platform`, such as `⌘K` or `Ctrl+K`. */
export function shortcutLabel(id: ShortcutId, platform: Platform): string {
  return formatAccelerator(acceleratorFor(id, platform), platform);
}
