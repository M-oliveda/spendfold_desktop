import { describe, expect, it } from "vitest";

import {
  acceleratorFor,
  formatAccelerator,
  shortcut,
  shortcutLabel,
  SHORTCUTS,
} from "./shortcuts.ts";

import type { ShortcutId } from "./shortcuts.ts";

describe("SHORTCUTS", () => {
  it("gives every shortcut its own id and accelerator", () => {
    const ids = SHORTCUTS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const platform of ["darwin", "linux", "win32"] as const) {
      const keys = ids.map((id) => acceleratorFor(id, platform));
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("finds a shortcut by id and refuses an unknown one", () => {
    expect(shortcut("lock").accelerator).toBe("CmdOrCtrl+L");
    expect(() => shortcut("nope" as ShortcutId)).toThrow(
      "Unknown shortcut: nope"
    );
  });
});

describe("acceleratorFor", () => {
  it("uses the help key of each OS", () => {
    expect(acceleratorFor("help", "darwin")).toBe("Cmd+?");
    expect(acceleratorFor("help", "win32")).toBe("F1");
    expect(acceleratorFor("help", "linux")).toBe("F1");
    expect(acceleratorFor("print", "darwin")).toBe("CmdOrCtrl+P");
  });
});

describe("formatAccelerator", () => {
  it("writes shortcuts the way each OS does", () => {
    expect(formatAccelerator("CmdOrCtrl+k", "darwin")).toBe("⌘K");
    expect(formatAccelerator("CmdOrCtrl+K", "win32")).toBe("Ctrl+K");
    expect(formatAccelerator("CmdOrCtrl+,", "linux")).toBe("Ctrl+,");
    expect(formatAccelerator("Cmd+?", "darwin")).toBe("⌘?");
    expect(formatAccelerator("F1", "win32")).toBe("F1");
  });
});

describe("shortcutLabel", () => {
  it("labels a shortcut for the OS", () => {
    expect(shortcutLabel("commandPalette", "darwin")).toBe("⌘K");
    expect(shortcutLabel("help", "linux")).toBe("F1");
  });
});
