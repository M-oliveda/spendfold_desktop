import { randomBytes } from "node:crypto";
import fs from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { createFileTransport, createLogger } from "../../lib/logger.ts";
import { resolveDataPaths } from "../../lib/paths.ts";
import { createPreferencesStore } from "../../lib/preferences.ts";
import { createSessionStore } from "../../session/session-store.ts";
import { seedAttachments } from "./dataset/attachments.ts";
import { seedCatalog } from "./dataset/catalog.ts";
import { seedExpenses } from "./dataset/expenses.ts";
import { seedSettings } from "./dataset/settings.ts";
import { seedUsers } from "./dataset/users.ts";
import { clearSeedTarget, prepareSeedTarget, SEED_MANIFEST } from "./guards.ts";

import type { IKdfParams } from "../../crypto/kdf.ts";
import type { IClock } from "../../lib/clock.ts";
import type { ILogger } from "../../lib/logger.ts";
import type { ISessionStore } from "../../session/session-store.ts";
import type { ISeedOptions } from "./options.ts";

/** Bumped when the dataset changes, so old folders can be told apart. */
export const SEED_VERSION = 3;

/** What a dataset step may use while the folder is being built. */
export interface ISeedContext {
  readonly options: ISeedOptions;
  /** The temporary folder being built; renamed into place at the end. */
  readonly dir: string;
  readonly clock: IClock;
  readonly logger: ILogger;
  /** Argon2id cost; tests lower it, the seed itself uses the app's. */
  readonly kdf: IKdfParams | undefined;
  /**
   * How much of the bulk data to write: 1 for the real seed (about 50,000
   * expenses), less in tests (MASTERPLAN 8.1 "Tests"). Not a CLI option.
   */
  readonly scale: number;
  /** Adds to the row counts written to the manifest and the summary. */
  readonly count: (table: string, rows: number) => void;
  /**
   * The seed's session. The users step signs `admin` in; later steps write
   * through the feature services as `admin`. `runSeed` locks it (closing
   * the database and wiping the data key) before the folder is renamed.
   */
  readonly session: ISessionStore;
}

/** One part of the dataset (users, catalog, expenses, attachments, settings). */
export type SeedStep = (context: ISeedContext) => Promise<void>;

/**
 * The ordered dataset steps (MASTERPLAN 8.1); each phase adds its step
 * here. Users first: the setup service creates the folder itself and signs
 * `admin` in for the steps after it.
 */
export const DATASET_STEPS: readonly SeedStep[] = [
  seedUsers,
  seedCatalog,
  seedExpenses,
  seedAttachments,
  seedSettings,
];

/** What `runSeed` reports; it never holds the password or any key. */
export interface ISeedSummary {
  readonly dataDir: string;
  readonly anchor: string;
  readonly currency: string;
  readonly counts: Readonly<Record<string, number>>;
  readonly durationMs: number;
}

/** What {@link runSeed} needs; injected so tests control time and failures. */
export interface ISeedDeps {
  readonly clock: IClock;
  readonly steps?: readonly SeedStep[];
  /** Argon2id cost of the seeded keyring entries; tests lower it. */
  readonly kdf?: IKdfParams;
  /** The bulk data's scale (1 by default); tests lower it. */
  readonly scale?: number;
  /** `fs.rename`; replaced in tests to simulate Windows lock errors. */
  readonly rename?: (from: string, to: string) => Promise<void>;
  /** Waits between rename attempts; replaced in tests. */
  readonly sleep?: (ms: number) => Promise<void>;
}

/** Errors a Windows antivirus or indexer can cause while a folder is busy. */
const RETRYABLE_RENAME = new Set(["EPERM", "EBUSY", "EACCES"]);
const RENAME_ATTEMPTS = 5;

async function renameWithRetry(
  from: string,
  to: string,
  doRename: (from: string, to: string) => Promise<void>,
  sleep: (ms: number) => Promise<void>
): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await doRename(from, to);
      return;
    } catch (error) {
      const code: unknown = Reflect.get(Object(error), "code");
      if (
        attempt >= RENAME_ATTEMPTS ||
        typeof code !== "string" ||
        !RETRYABLE_RENAME.has(code)
      ) {
        throw error;
      }
      await sleep(100 * attempt);
    }
  }
}

/**
 * Builds a development data folder (MASTERPLAN 8.1, D34). The folder is
 * built in a temporary sibling and renamed into place only when every step
 * has finished, so a failed or interrupted run never leaves a half-seeded
 * folder; the temporary folder is removed on failure. The result opens in
 * the app like a folder made by the setup wizard (once the setup step lands
 * in Phase 5).
 */
export async function runSeed(
  options: ISeedOptions,
  deps: ISeedDeps
): Promise<ISeedSummary> {
  const started = deps.clock.now().getTime();
  const target = await prepareSeedTarget(options.dataDir, options.reset);
  const building = `${target.dir}.seed-${randomBytes(4).toString("hex")}`;
  const paths = resolveDataPaths({
    appEnv: "local",
    dataDirOverride: building,
    documentsDir: undefined,
    userDataDir: building,
  });
  const counts: Record<string, number> = {};
  const session = createSessionStore({ onLock: () => undefined });

  await mkdir(paths.logsDir, { recursive: true });
  const handle = createLogger({
    level: "info",
    appEnv: "local",
    version: `seed-${String(SEED_VERSION)}`,
    transports: [createFileTransport(paths.logsDir)],
  });
  const { logger } = handle;
  // The log files must be flushed before the folder is renamed, and a second
  // close would wait for an event that already fired.
  let closed = false;
  const close = async (): Promise<void> => {
    if (!closed) {
      closed = true;
      await handle.close();
    }
  };

  try {
    const context: ISeedContext = {
      options,
      dir: building,
      clock: deps.clock,
      logger,
      kdf: deps.kdf,
      scale: deps.scale ?? 1,
      count: (table, rows) => {
        counts[table] = (counts[table] ?? 0) + rows;
      },
      session,
    };
    logger.info("seed started", {
      anchor: options.anchor,
      currency: options.currency,
    });
    for (const step of deps.steps ?? DATASET_STEPS) {
      await step(context);
    }
    session.lock("manual");

    createPreferencesStore({
      file: paths.preferencesFile,
      fs,
      logger,
    }).update({ language: "en", theme: "system" });
    await writeFile(
      join(building, SEED_MANIFEST),
      `${JSON.stringify(
        {
          seedVersion: SEED_VERSION,
          anchor: options.anchor,
          currency: options.currency,
          createdAt: deps.clock.now().toISOString(),
          counts,
        },
        null,
        2
      )}\n`,
      "utf8"
    );
    logger.info("seed finished", { counts });
    await close();

    await clearSeedTarget(target);
    await renameWithRetry(
      building,
      target.dir,
      deps.rename ?? rename,
      deps.sleep ??
        ((ms) =>
          new Promise((resolve) => {
            setTimeout(resolve, ms);
          }))
    );
  } catch (error) {
    session.lock("manual");
    await close();
    await rm(building, { recursive: true, force: true });
    throw error;
  }

  return {
    dataDir: target.dir,
    anchor: options.anchor,
    currency: options.currency,
    counts,
    durationMs: deps.clock.now().getTime() - started,
  };
}
