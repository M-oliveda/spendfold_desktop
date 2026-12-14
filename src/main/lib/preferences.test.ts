import { describe, expect, it, vi } from "vitest";

import { createPreferencesStore } from "./preferences.ts";

import type { ILogger } from "./logger.ts";
import type { IPreferencesFs } from "./preferences.ts";

const FILE = "/data/preferences.json";

function fakeLogger(): ILogger {
  const logger: ILogger = {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    child: () => logger,
  };
  return logger;
}

function fakeFs(files: Record<string, string> = {}): IPreferencesFs {
  return {
    readFileSync: vi.fn((path: string) => {
      const content = files[path];
      if (content === undefined) {
        throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
      }
      return content;
    }),
    writeFileSync: vi.fn((path: string, data: string) => {
      files[path] = data;
    }),
    renameSync: vi.fn((from: string, to: string) => {
      const content = files[from];
      if (content !== undefined) {
        files[to] = content;
        Reflect.deleteProperty(files, from);
      }
    }),
    mkdirSync: vi.fn(),
  };
}

describe("createPreferencesStore", () => {
  it("starts from the defaults when the file is missing, silently", () => {
    const logger = fakeLogger();
    const store = createPreferencesStore({ file: FILE, fs: fakeFs(), logger });
    expect(store.get()).toStrictEqual({
      theme: "system",
      updateCheck: true,
      sidebarCollapsed: false,
    });
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it("reads a valid file", () => {
    const fs = fakeFs({ [FILE]: '{"language":"fr","theme":"dark"}' });
    const store = createPreferencesStore({
      file: FILE,
      fs,
      logger: fakeLogger(),
    });
    expect(store.get()).toStrictEqual({
      language: "fr",
      theme: "dark",
      updateCheck: true,
      sidebarCollapsed: false,
    });
  });

  it("uses the defaults and warns when the file is invalid", () => {
    const logger = fakeLogger();
    const fs = fakeFs({ [FILE]: '{"theme":"neon"}' });
    const store = createPreferencesStore({ file: FILE, fs, logger });
    expect(store.get()).toStrictEqual({
      theme: "system",
      updateCheck: true,
      sidebarCollapsed: false,
    });
    expect(logger.warn).toHaveBeenCalledWith(
      "preferences.json is invalid; using defaults"
    );
  });

  it("uses the defaults and warns when the file is not JSON", () => {
    const logger = fakeLogger();
    const fs = fakeFs({ [FILE]: "{oops" });
    const store = createPreferencesStore({ file: FILE, fs, logger });
    expect(store.get()).toStrictEqual({
      theme: "system",
      updateCheck: true,
      sidebarCollapsed: false,
    });
    expect(logger.warn).toHaveBeenCalledWith(
      "preferences.json cannot be read; using defaults",
      expect.objectContaining({ error: expect.any(SyntaxError) as unknown })
    );
  });

  it("warns when the read fails for another reason", () => {
    const logger = fakeLogger();
    const fs = fakeFs();
    vi.mocked(fs.readFileSync).mockImplementation(() => {
      throw new Error("EACCES: permission denied");
    });
    createPreferencesStore({ file: FILE, fs, logger });
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it("saves through a temporary file and returns the merged value", () => {
    const files: Record<string, string> = {};
    const fs = fakeFs(files);
    const store = createPreferencesStore({
      file: FILE,
      fs,
      logger: fakeLogger(),
    });

    const next = store.update({ language: "es" });

    expect(next).toStrictEqual({
      language: "es",
      theme: "system",
      updateCheck: true,
      sidebarCollapsed: false,
    });
    expect(store.get()).toBe(next);
    expect(fs.mkdirSync).toHaveBeenCalledWith("/data", { recursive: true });
    expect(fs.writeFileSync).toHaveBeenCalledWith(
      `${FILE}.tmp`,
      expect.any(String),
      "utf8"
    );
    expect(fs.renameSync).toHaveBeenCalledWith(`${FILE}.tmp`, FILE);
    expect(JSON.parse(files[FILE] ?? "")).toStrictEqual(next);
  });

  it("refuses an invalid update and keeps the current value", () => {
    const store = createPreferencesStore({
      file: FILE,
      fs: fakeFs(),
      logger: fakeLogger(),
    });
    expect(() =>
      store.update({
        window: { x: 0, y: 0, width: -1, height: 700, maximized: false },
      })
    ).toThrow();
    expect(store.get()).toStrictEqual({
      theme: "system",
      updateCheck: true,
      sidebarCollapsed: false,
    });
  });
});
