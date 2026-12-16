import { describe, expect, it } from "vitest";

import { useUiStore } from "./ui.ts";

describe("useUiStore", () => {
  it("opens and closes the command palette", () => {
    expect(useUiStore.getState().commandPaletteOpen).toBe(false);
    useUiStore.getState().setCommandPaletteOpen(true);
    expect(useUiStore.getState().commandPaletteOpen).toBe(true);
    useUiStore.getState().setCommandPaletteOpen(false);
  });
});
