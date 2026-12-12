import { basename, join } from "node:path";

import { FuseState, FuseV1Options } from "@electron/fuses";

/** A Fuse name as `@electron/fuses` spells it, such as `RunAsNode`. */
export type FuseName = keyof typeof FuseV1Options;

/** The Fuses the build must have, by name: `true` is enabled. */
export type ExpectedFuses = Readonly<Partial<Record<FuseName, boolean>>>;

function isFuseName(name: string): name is FuseName {
  return Object.hasOwn(FuseV1Options, name) && Number.isNaN(Number(name));
}

/**
 * Reads the `electronFuses` block of `electron-builder.yml`, the single
 * source of the expected Fuses, so the smoke test checks exactly what the
 * build was told to set. Keys are camelCase there (`runAsNode`).
 *
 * @throws Error when the block is missing, empty, or names an unknown Fuse.
 */
export function readBuilderFuses(yaml: string): ExpectedFuses {
  const lines = yaml.split(/\r?\n/);
  const start = lines.findIndex((line) => line === "electronFuses:");
  if (start === -1) {
    throw new Error("electron-builder.yml has no electronFuses block.");
  }
  const fuses: Partial<Record<FuseName, boolean>> = {};
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) {
      break;
    }
    const match = /^\s+(\w+):\s*(true|false)\s*$/.exec(line);
    if (match?.[1] !== undefined) {
      const name = match[1].charAt(0).toUpperCase() + match[1].slice(1);
      if (!isFuseName(name)) {
        throw new Error(`Unknown Fuse in electron-builder.yml: ${match[1]}`);
      }
      fuses[name] = match[2] === "true";
    }
  }
  if (Object.keys(fuses).length === 0) {
    throw new Error("electron-builder.yml sets no Fuses.");
  }
  return fuses;
}

/**
 * Compares a packaged binary's Fuse wire (`getCurrentFuseWire`) with the
 * expected Fuses and describes each difference; empty means they match.
 */
export function diffFuses(
  wire: Readonly<Partial<Record<number, FuseState>>>,
  expected: ExpectedFuses
): string[] {
  const problems: string[] = [];
  for (const [name, enabled] of Object.entries(expected)) {
    if (!isFuseName(name)) {
      continue;
    }
    const want = enabled ? FuseState.ENABLE : FuseState.DISABLE;
    const actual = wire[FuseV1Options[name]];
    if (actual !== want) {
      problems.push(
        `${name} is ${describeFuse(actual)}, expected ${enabled ? "enabled" : "disabled"}`
      );
    }
  }
  return problems;
}

function describeFuse(state: FuseState | undefined): string {
  switch (state) {
    case FuseState.ENABLE:
      return "enabled";
    case FuseState.DISABLE:
      return "disabled";
    case FuseState.REMOVED:
      return "removed";
    case FuseState.INHERIT:
      return "inherited";
    case undefined:
      return "missing";
  }
}

/** Log messages a packaged app must write, in order, to pass the smoke test. */
export const STARTUP_MESSAGES = [
  "app starting",
  "native modules loaded",
  "window loaded",
] as const;

/** The message the app writes when it quits cleanly. */
export const STOPPED_MESSAGE = "app stopped";

/** One parsed log line: the fields the smoke test reads. */
export interface ILogEntry {
  readonly message: string;
  readonly level: string;
  readonly argon2id?: unknown;
}

/** Parses Winston's JSON lines; lines that are not JSON objects are skipped. */
export function parseLogLines(text: string): ILogEntry[] {
  const entries: ILogEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    try {
      const value: unknown = JSON.parse(line);
      if (
        typeof value === "object" &&
        value !== null &&
        typeof Reflect.get(value, "message") === "string" &&
        typeof Reflect.get(value, "level") === "string"
      ) {
        entries.push(value as ILogEntry);
      }
    } catch {
      // Not a log entry (an empty line, or a line cut off mid-write).
    }
  }
  return entries;
}

/** The required messages not yet logged. */
export function missingMessages(
  entries: readonly ILogEntry[],
  required: readonly string[]
): string[] {
  const seen = new Set(entries.map((entry) => entry.message));
  return required.filter((message) => !seen.has(message));
}

/**
 * Problems in a finished log: errors, or a native-module check that did not
 * run Argon2id. Empty means the log is clean.
 */
export function logProblems(entries: readonly ILogEntry[]): string[] {
  const problems = entries
    .filter((entry) => entry.level === "error")
    .map((entry) => `error logged: ${entry.message}`);
  const native = entries.find(
    (entry) => entry.message === "native modules loaded"
  );
  if (native !== undefined && native.argon2id !== true) {
    problems.push("the native check did not run Argon2id");
  }
  return problems;
}

/**
 * The executable inside a packaged app: `Foo.app` becomes
 * `Foo.app/Contents/MacOS/Foo` (electron-builder names it after the
 * product); other paths are the executable already.
 */
export function resolveExecutable(appPath: string): string {
  if (appPath.endsWith(".app")) {
    return join(appPath, "Contents", "MacOS", basename(appPath, ".app"));
  }
  return appPath;
}

/**
 * How to ask the app to quit. Windows has no SIGTERM: `taskkill` without
 * `/F` posts WM_CLOSE to its windows, so the app closes them and quits.
 */
export function quitRequest(
  platform: NodeJS.Platform,
  pid: number
):
  | { readonly kind: "signal"; readonly signal: "SIGTERM" }
  | {
      readonly kind: "command";
      readonly command: string;
      readonly args: readonly string[];
    } {
  if (platform === "win32") {
    return {
      kind: "command",
      command: "taskkill",
      args: ["/PID", String(pid)],
    };
  }
  return { kind: "signal", signal: "SIGTERM" };
}

/** Strings only the development seed contains (MASTERPLAN 8.1). */
export const SEED_MARKERS = [
  "SPENDFOLD_SEED_PASSWORD",
  "seed-manifest",
] as const;

/** A file to scan: its path (for the report) and its contents. */
export interface IScannedFile {
  readonly path: string;
  readonly content: string;
}

/** Each file that contains seed code, with the marker found. */
export function findSeedMarkers(files: Iterable<IScannedFile>): string[] {
  const hits: string[] = [];
  for (const file of files) {
    for (const marker of SEED_MARKERS) {
      if (file.content.includes(marker)) {
        hits.push(`${file.path} contains "${marker}"`);
      }
    }
  }
  return hits;
}
