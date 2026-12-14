import { isAbsolute, join } from "node:path";

import type { AppEnv } from "../../shared/schemas/app.ts";

/** The data folder's name in `Documents`, per environment (MASTERPLAN 10.1). */
export const DATA_FOLDER_NAMES: Readonly<Record<AppEnv, string>> = {
  local: "Spendfold-local",
  preview: "Spendfold-preview",
  development: "Spendfold-dev",
  staging: "Spendfold-rc",
  production: "Spendfold",
};

/** Where the data folder came from. */
export type DataDirSource = "env" | "documents" | "userData";

/** Every file Spendfold keeps on disk (MASTERPLAN 4.4). */
export interface IDataPaths {
  readonly dataDir: string;
  readonly source: DataDirSource;
  readonly databaseFile: string;
  readonly keyringFile: string;
  readonly preferencesFile: string;
  readonly logsDir: string;
}

/** What {@link resolveDataPaths} needs, injected so it runs without Electron. */
export interface IResolveDataPathsInput {
  readonly appEnv: AppEnv;
  /** `SPENDFOLD_DATA_DIR`, when set. */
  readonly dataDirOverride: string | undefined;
  /** `app.getPath("documents")` when it exists, else `undefined`. */
  readonly documentsDir: string | undefined;
  /** `app.getPath("userData")`. */
  readonly userDataDir: string;
}

/**
 * Resolves the data folder (MASTERPLAN 4.4): `SPENDFOLD_DATA_DIR` first (for
 * development and tests), then `Documents/Spendfold[-env]`, then the
 * `userData` folder when `Documents` is missing (some Linux setups).
 *
 * @throws Error when `SPENDFOLD_DATA_DIR` is set but not absolute: a relative
 *   path would depend on the working directory, which differs per launcher.
 */
export function resolveDataPaths(input: IResolveDataPathsInput): IDataPaths {
  const override = input.dataDirOverride?.trim();
  let dataDir: string;
  let source: DataDirSource;
  if (override !== undefined && override !== "") {
    if (!isAbsolute(override)) {
      throw new Error("SPENDFOLD_DATA_DIR must be an absolute path.");
    }
    dataDir = override;
    source = "env";
  } else if (input.documentsDir === undefined) {
    dataDir = join(input.userDataDir, DATA_FOLDER_NAMES[input.appEnv]);
    source = "userData";
  } else {
    dataDir = join(input.documentsDir, DATA_FOLDER_NAMES[input.appEnv]);
    source = "documents";
  }
  return {
    dataDir,
    source,
    databaseFile: join(dataDir, "spendfold.db"),
    keyringFile: join(dataDir, "keyring.json"),
    preferencesFile: join(dataDir, "preferences.json"),
    logsDir: join(dataDir, "logs"),
  };
}

/** Where the app finds its SQL migrations. */
export interface IMigrationsLocation {
  readonly isPackaged: boolean;
  /** `process.resourcesPath`: electron-builder copies `drizzle/` there. */
  readonly resourcesPath: string;
  /** `app.getAppPath()`: the project folder in development. */
  readonly appPath: string;
}

/**
 * The folder of generated migrations (MASTERPLAN 4.3): the packaged app's
 * `resources/drizzle` (`extraResources` in electron-builder.yml), else the
 * project's `drizzle/`.
 */
export function resolveMigrationsFolder(location: IMigrationsLocation): string {
  return location.isPackaged
    ? join(location.resourcesPath, "drizzle")
    : join(location.appPath, "drizzle");
}
