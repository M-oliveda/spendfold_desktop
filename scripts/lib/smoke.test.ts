import { readFileSync } from "node:fs";
import { join } from "node:path";

import { FuseState, FuseV1Options } from "@electron/fuses";
import { describe, expect, it } from "vitest";

import {
  diffFuses,
  findSeedMarkers,
  logProblems,
  missingMessages,
  parseLogLines,
  quitRequest,
  readBuilderFuses,
  resolveExecutable,
  STARTUP_MESSAGES,
} from "./smoke.ts";

import type { ExpectedFuses } from "./smoke.ts";

const BUILDER_YML = readFileSync(
  join(import.meta.dirname, "../../electron-builder.yml"),
  "utf8"
);

describe("readBuilderFuses", () => {
  it("reads the Fuses electron-builder.yml sets (MASTERPLAN 4.1)", () => {
    expect(readBuilderFuses(BUILDER_YML)).toEqual({
      RunAsNode: false,
      EnableCookieEncryption: true,
      EnableNodeOptionsEnvironmentVariable: false,
      EnableNodeCliInspectArguments: false,
      EnableEmbeddedAsarIntegrityValidation: true,
      OnlyLoadAppFromAsar: true,
      LoadBrowserProcessSpecificV8Snapshot: false,
      GrantFileProtocolExtraPrivileges: false,
    });
  });

  it("stops at the next top-level key and skips comments", () => {
    const yaml = [
      "appId: x",
      "electronFuses:",
      "  # a comment",
      "  runAsNode: false",
      "publish:",
      "  onlyLoadAppFromAsar: false",
    ].join("\r\n");
    expect(readBuilderFuses(yaml)).toEqual({ RunAsNode: false });
  });

  it("rejects a missing, empty or unknown Fuses block", () => {
    expect(() => readBuilderFuses("appId: x\n")).toThrow(/no electronFuses/);
    expect(() => readBuilderFuses("electronFuses:\nappId: x\n")).toThrow(
      /sets no Fuses/
    );
    expect(() =>
      readBuilderFuses("electronFuses:\n  runAsNodes: false\n")
    ).toThrow(/Unknown Fuse.*runAsNodes/);
    // The enum's reverse mapping ("0" → "RunAsNode") is not a Fuse name.
    expect(() => readBuilderFuses("electronFuses:\n  0: false\n")).toThrow(
      /Unknown Fuse/
    );
  });
});

describe("diffFuses", () => {
  const expected: ExpectedFuses = {
    RunAsNode: false,
    EnableCookieEncryption: true,
  };

  it("passes a wire that matches", () => {
    expect(
      diffFuses(
        {
          [FuseV1Options.RunAsNode]: FuseState.DISABLE,
          [FuseV1Options.EnableCookieEncryption]: FuseState.ENABLE,
          [FuseV1Options.WasmTrapHandlers]: FuseState.ENABLE,
        },
        expected
      )
    ).toEqual([]);
  });

  it("describes every difference", () => {
    expect(
      diffFuses(
        {
          [FuseV1Options.RunAsNode]: FuseState.ENABLE,
          [FuseV1Options.EnableCookieEncryption]: FuseState.DISABLE,
        },
        expected
      )
    ).toEqual([
      "RunAsNode is enabled, expected disabled",
      "EnableCookieEncryption is disabled, expected enabled",
    ]);
    expect(
      diffFuses(
        {
          [FuseV1Options.RunAsNode]: FuseState.REMOVED,
          [FuseV1Options.EnableCookieEncryption]: FuseState.INHERIT,
        },
        expected
      )
    ).toEqual([
      "RunAsNode is removed, expected disabled",
      "EnableCookieEncryption is inherited, expected enabled",
    ]);
    expect(diffFuses({}, { RunAsNode: false })).toEqual([
      "RunAsNode is missing, expected disabled",
    ]);
  });

  it("ignores names that are not Fuses", () => {
    const odd = { Nope: true } as unknown as ExpectedFuses;
    expect(diffFuses({}, odd)).toEqual([]);
  });
});

describe("log checks", () => {
  const log = [
    JSON.stringify({ level: "info", message: "app starting" }),
    "",
    "not json",
    "42",
    JSON.stringify({ level: "info" }),
    JSON.stringify({
      level: "info",
      message: "native modules loaded",
      argon2id: true,
    }),
    '{"level":"info","message":"window lo',
  ].join("\n");

  it("parses JSON lines and skips everything else", () => {
    expect(parseLogLines(log).map((entry) => entry.message)).toEqual([
      "app starting",
      "native modules loaded",
    ]);
  });

  it("lists the startup messages not logged yet", () => {
    expect(missingMessages(parseLogLines(log), STARTUP_MESSAGES)).toEqual([
      "window loaded",
    ]);
  });

  it("reports logged errors and a native check without Argon2id", () => {
    expect(logProblems(parseLogLines(log))).toEqual([]);
    expect(
      logProblems([
        { level: "error", message: "uncaught exception" },
        { level: "info", message: "native modules loaded", argon2id: false },
      ])
    ).toEqual([
      "error logged: uncaught exception",
      "the native check did not run Argon2id",
    ]);
    expect(logProblems([])).toEqual([]);
  });
});

describe("resolveExecutable", () => {
  it("finds the executable inside a macOS app bundle", () => {
    expect(resolveExecutable("/r/mac-arm64/Spendfold RC.app")).toBe(
      "/r/mac-arm64/Spendfold RC.app/Contents/MacOS/Spendfold RC"
    );
  });

  it("keeps a Windows or Linux executable", () => {
    expect(resolveExecutable("/r/linux-unpacked/spendfold-rc")).toBe(
      "/r/linux-unpacked/spendfold-rc"
    );
  });
});

describe("quitRequest", () => {
  it("uses taskkill without /F on Windows", () => {
    expect(quitRequest("win32", 42)).toEqual({
      kind: "command",
      command: "taskkill",
      args: ["/PID", "42"],
    });
  });

  it("sends SIGTERM elsewhere", () => {
    expect(quitRequest("linux", 42)).toEqual({
      kind: "signal",
      signal: "SIGTERM",
    });
    expect(quitRequest("darwin", 42).kind).toBe("signal");
  });
});

describe("findSeedMarkers", () => {
  it("reports each file that contains seed code", () => {
    expect(
      findSeedMarkers([
        { path: "out/main/index.js", content: "createApp()" },
        {
          path: "out/main/seed.js",
          content: "SPENDFOLD_SEED_PASSWORD seed-manifest.json",
        },
      ])
    ).toEqual([
      'out/main/seed.js contains "SPENDFOLD_SEED_PASSWORD"',
      'out/main/seed.js contains "seed-manifest"',
    ]);
  });

  it("passes clean files", () => {
    expect(findSeedMarkers([])).toEqual([]);
  });
});
