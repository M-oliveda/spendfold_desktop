import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { parseAppEnv } from "./app-env.ts";
import { AppError, toErrorData } from "./app-error.ts";
import { SYSTEM_CLOCK } from "./clock.ts";
import { resolveDataPaths, resolveMigrationsFolder } from "./paths.ts";

describe("parseAppEnv", () => {
  it.each([[undefined], [""]])("treats %j as a local build", (value) => {
    expect(parseAppEnv(value)).toBe("local");
  });

  it("accepts every environment", () => {
    expect(parseAppEnv("staging")).toBe("staging");
    expect(parseAppEnv("production")).toBe("production");
  });

  it("refuses an unknown value instead of guessing", () => {
    expect(() => parseAppEnv("prod")).toThrow("Unknown APP_ENV: prod");
  });
});

describe("resolveDataPaths", () => {
  const base = {
    appEnv: "production",
    dataDirOverride: undefined,
    documentsDir: "/home/ana/Documents",
    userDataDir: "/home/ana/.config/Spendfold",
  } as const;

  it("uses Documents/Spendfold in production", () => {
    expect(resolveDataPaths(base)).toStrictEqual({
      dataDir: "/home/ana/Documents/Spendfold",
      source: "documents",
      databaseFile: "/home/ana/Documents/Spendfold/spendfold.db",
      keyringFile: "/home/ana/Documents/Spendfold/keyring.json",
      preferencesFile: "/home/ana/Documents/Spendfold/preferences.json",
      logsDir: "/home/ana/Documents/Spendfold/logs",
    });
  });

  it.each([
    ["local", "Spendfold-local"],
    ["preview", "Spendfold-preview"],
    ["development", "Spendfold-dev"],
    ["staging", "Spendfold-rc"],
  ] as const)("gives %s its own folder, %s", (appEnv, folder) => {
    expect(resolveDataPaths({ ...base, appEnv }).dataDir).toBe(
      `/home/ana/Documents/${folder}`
    );
  });

  it("falls back to userData when Documents is missing", () => {
    const paths = resolveDataPaths({ ...base, documentsDir: undefined });
    expect(paths.dataDir).toBe("/home/ana/.config/Spendfold/Spendfold");
    expect(paths.source).toBe("userData");
  });

  it("lets SPENDFOLD_DATA_DIR override everything", () => {
    const paths = resolveDataPaths({
      ...base,
      dataDirOverride: " /tmp/spendfold-test ",
    });
    expect(paths.dataDir).toBe("/tmp/spendfold-test");
    expect(paths.source).toBe("env");
  });

  it("ignores a blank SPENDFOLD_DATA_DIR", () => {
    expect(resolveDataPaths({ ...base, dataDirOverride: "  " }).source).toBe(
      "documents"
    );
  });

  it("refuses a relative SPENDFOLD_DATA_DIR", () => {
    expect(() =>
      resolveDataPaths({ ...base, dataDirOverride: "data" })
    ).toThrow("SPENDFOLD_DATA_DIR must be an absolute path.");
  });
});

describe("AppError", () => {
  it("carries the stable code and its symbolic name", () => {
    const error = new AppError("FORBIDDEN");
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("AppError");
    expect(error.message).toBe("FORBIDDEN");
    expect(error.code).toBe("SPF-3002");
  });

  it("keeps the cause for logs", () => {
    const cause = new Error("disk full");
    expect(new AppError("UNEXPECTED", { cause }).cause).toBe(cause);
  });
});

describe("toErrorData", () => {
  it("keeps an AppError's code, params and issues", () => {
    const error = new AppError("VALIDATION_FAILED", {
      params: { max: 80 },
      issues: [{ path: ["name"], code: "too_big" }],
    });
    expect(toErrorData(error)).toStrictEqual({
      code: "SPF-2001",
      params: { max: 80 },
      issues: [{ path: ["name"], code: "too_big" }],
    });
  });

  it("leaves out details an AppError does not have", () => {
    expect(toErrorData(new AppError("SESSION_LOCKED"))).toStrictEqual({
      code: "SPF-3001",
    });
  });

  it.each([[new Error("/Users/ana/secret path")], ["text"], [undefined]])(
    "hides anything else behind SPF-9001: %s",
    (thrown) => {
      expect(toErrorData(thrown)).toStrictEqual({ code: "SPF-9001" });
    }
  );
});

describe("SYSTEM_CLOCK", () => {
  it("returns the current time", () => {
    const before = Date.now();
    const now = SYSTEM_CLOCK.now().getTime();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });
});

describe("resolveMigrationsFolder", () => {
  it("uses resources/drizzle when packaged and the project folder otherwise", () => {
    const location = { resourcesPath: "/res", appPath: "/app" };
    expect(resolveMigrationsFolder({ ...location, isPackaged: true })).toBe(
      join("/res", "drizzle")
    );
    expect(resolveMigrationsFolder({ ...location, isPackaged: false })).toBe(
      join("/app", "drizzle")
    );
  });
});
