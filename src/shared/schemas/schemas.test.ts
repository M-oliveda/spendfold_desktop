import { describe, expect, it } from "vitest";

import { appInfoSchema } from "./app.ts";
import { LOG_MESSAGE_MAX_LENGTH, logWriteSchema } from "./log.ts";
import { menuCommandSchema } from "./menu.ts";
import {
  preferencesSchema,
  preferencesUpdateSchema,
  uiPreferencesSchema,
} from "./preferences.ts";

describe("appInfoSchema", () => {
  const info = {
    version: "0.1.0",
    env: "local",
    platform: "darwin",
    language: "es",
    regionalLocale: "es-AR",
  };

  it("accepts a complete app info", () => {
    expect(appInfoSchema.parse(info)).toStrictEqual(info);
  });

  it("rejects unknown keys, so nothing extra leaks to the renderer", () => {
    expect(appInfoSchema.safeParse({ ...info, dataDir: "/x" }).success).toBe(
      false
    );
  });

  it("rejects an unsupported language or environment", () => {
    expect(appInfoSchema.safeParse({ ...info, language: "de" }).success).toBe(
      false
    );
    expect(appInfoSchema.safeParse({ ...info, env: "test" }).success).toBe(
      false
    );
  });
});

describe("logWriteSchema", () => {
  it("accepts a message with flat, primitive context", () => {
    const entry = {
      level: "warn",
      message: "Query failed",
      context: { code: "SPF-9001", retry: 2, fatal: false, id: null },
    };
    expect(logWriteSchema.parse(entry)).toStrictEqual(entry);
  });

  it("accepts a message without context", () => {
    expect(
      logWriteSchema.safeParse({ level: "info", message: "x" }).success
    ).toBe(true);
  });

  it.each([
    ["an empty message", { level: "info", message: "" }],
    [
      "a message over the limit",
      { level: "info", message: "x".repeat(LOG_MESSAGE_MAX_LENGTH + 1) },
    ],
    ["an unknown level", { level: "silly", message: "x" }],
    ["nested context", { level: "info", message: "x", context: { a: {} } }],
    [
      "more than 20 context keys",
      {
        level: "info",
        message: "x",
        context: Object.fromEntries(
          Array.from({ length: 21 }, (_, index) => [`k${String(index)}`, 1])
        ),
      },
    ],
    ["unknown keys", { level: "info", message: "x", stack: "..." }],
  ])("rejects %s", (_name, entry) => {
    expect(logWriteSchema.safeParse(entry).success).toBe(false);
  });
});

describe("preferencesSchema", () => {
  it("defaults the theme and leaves the language to the OS", () => {
    expect(preferencesSchema.parse({})).toStrictEqual({
      theme: "system",
      updateCheck: true,
      sidebarCollapsed: false,
    });
  });

  it("keeps the update check unless the user turned it off", () => {
    expect(preferencesSchema.parse({ updateCheck: false }).updateCheck).toBe(
      false
    );
    expect(preferencesSchema.safeParse({ updateCheck: "no" }).success).toBe(
      false
    );
  });

  it("drops unknown keys written by a newer version", () => {
    expect(
      preferencesSchema.parse({ theme: "dark", futureOption: true })
    ).toStrictEqual({
      theme: "dark",
      updateCheck: true,
      sidebarCollapsed: false,
    });
  });

  it("accepts saved window bounds", () => {
    const window = {
      x: -1200,
      y: 40,
      width: 1280,
      height: 800,
      maximized: true,
    };
    expect(preferencesSchema.parse({ window }).window).toStrictEqual(window);
  });

  it("rejects fractional or empty window sizes", () => {
    const base = { x: 0, y: 0, width: 1024, height: 700, maximized: false };
    expect(
      preferencesSchema.safeParse({ window: { ...base, width: 0 } }).success
    ).toBe(false);
    expect(
      preferencesSchema.safeParse({ window: { ...base, x: 1.5 } }).success
    ).toBe(false);
  });
});

describe("uiPreferencesSchema and preferencesUpdateSchema", () => {
  it("accepts the renderer's view of the preferences, nothing more", () => {
    const view = { theme: "dark", language: "pt", sidebarCollapsed: true };
    expect(uiPreferencesSchema.parse(view)).toStrictEqual(view);
    expect(
      uiPreferencesSchema.safeParse({ ...view, updateCheck: false }).success
    ).toBe(false);
  });

  it("accepts a partial change and refuses an empty or unknown one", () => {
    expect(preferencesUpdateSchema.parse({ theme: "light" })).toStrictEqual({
      theme: "light",
    });
    expect(preferencesUpdateSchema.safeParse({}).success).toBe(false);
    expect(preferencesUpdateSchema.safeParse({ window: {} }).success).toBe(
      false
    );
    expect(preferencesUpdateSchema.safeParse({ theme: "blue" }).success).toBe(
      false
    );
  });
});

describe("menuCommandSchema", () => {
  it("accepts the menu's commands and known screens only", () => {
    expect(
      menuCommandSchema.parse({ command: "navigate", route: "about" })
    ).toStrictEqual({ command: "navigate", route: "about" });
    expect(
      menuCommandSchema.safeParse({ command: "toggleSidebar" }).success
    ).toBe(true);
    expect(
      menuCommandSchema.safeParse({ command: "navigate", route: "x" }).success
    ).toBe(false);
    expect(menuCommandSchema.safeParse({ command: "quit" }).success).toBe(
      false
    );
  });
});
