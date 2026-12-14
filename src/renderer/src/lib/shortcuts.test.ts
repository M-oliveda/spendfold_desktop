import { describe, expect, it } from "vitest";

import { useUiStore } from "@/stores/ui.ts";

import { formatShortcut } from "./shortcuts.ts";

describe("formatShortcut", () => {
  it("writes shortcuts the way each OS does", () => {
    expect(formatShortcut("k", "darwin")).toBe("⌘K");
    expect(formatShortcut("k", "win32")).toBe("Ctrl+K");
    expect(formatShortcut("b", "linux")).toBe("Ctrl+B");
  });
});

describe("useUiStore", () => {
  it("opens and closes the command palette", () => {
    expect(useUiStore.getState().commandPaletteOpen).toBe(false);
    useUiStore.getState().setCommandPaletteOpen(true);
    expect(useUiStore.getState().commandPaletteOpen).toBe(true);
    useUiStore.getState().setCommandPaletteOpen(false);
  });
});
