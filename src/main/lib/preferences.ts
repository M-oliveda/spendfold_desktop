import { dirname } from "node:path";

import { preferencesSchema } from "../../shared/schemas/preferences.ts";

import type { Preferences } from "../../shared/schemas/preferences.ts";
import type { ILogger } from "./logger.ts";

/**
 * The file operations the store needs. They are synchronous on purpose: the
 * window state is saved while the app quits, when an async write could be
 * cut off.
 */
export interface IPreferencesFs {
  readFileSync: (path: string, encoding: "utf8") => string;
  writeFileSync: (path: string, data: string, encoding: "utf8") => void;
  renameSync: (from: string, to: string) => void;
  mkdirSync: (path: string, options: { recursive: true }) => unknown;
}

/** Reads and saves `preferences.json` (MASTERPLAN 4.4). */
export interface IPreferencesStore {
  /** The current preferences, already validated. */
  get: () => Preferences;
  /** Merges `patch`, validates, saves atomically and returns the result. */
  update: (patch: Partial<Preferences>) => Preferences;
}

/** What {@link createPreferencesStore} needs. */
export interface ICreatePreferencesStoreOptions {
  readonly file: string;
  readonly fs: IPreferencesFs;
  readonly logger: ILogger;
}

function isMissingFile(error: unknown): boolean {
  // `Object()` boxes anything thrown, so reading `code` never fails.
  return Reflect.get(Object(error), "code") === "ENOENT";
}

/**
 * Loads `preferences.json`. A missing file gives the defaults; an unreadable
 * or invalid one also gives the defaults, with a warning, so a damaged file
 * never stops the app from starting. Writes go to a temporary file that is
 * then renamed over the real one, so a crash never leaves half a file.
 */
export function createPreferencesStore(
  options: ICreatePreferencesStoreOptions
): IPreferencesStore {
  const { file, fs, logger } = options;
  const defaults = preferencesSchema.parse({});

  let current: Preferences = defaults;
  try {
    const parsed = preferencesSchema.safeParse(
      JSON.parse(fs.readFileSync(file, "utf8"))
    );
    if (parsed.success) {
      current = parsed.data;
    } else {
      logger.warn("preferences.json is invalid; using defaults");
    }
  } catch (error) {
    if (!isMissingFile(error)) {
      logger.warn("preferences.json cannot be read; using defaults", {
        error,
      });
    }
  }

  return {
    get: () => current,
    update: (patch) => {
      const next = preferencesSchema.parse({ ...current, ...patch });
      const temporary = `${file}.tmp`;
      fs.mkdirSync(dirname(file), { recursive: true });
      fs.writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, "utf8");
      fs.renameSync(temporary, file);
      current = next;
      return next;
    },
  };
}
