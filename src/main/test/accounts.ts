// Test-only helpers for the account integration tests (MASTERPLAN 7): a real
// data folder in a temporary directory, real SQLCipher and real Argon2id with
// low test-only cost. Never imported by the app.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { normalizeRecoveryKey } from "../../shared/recovery-key.ts";
import { openDatabase } from "../db/client.ts";
import { createSetupService } from "../features/setup/service.ts";
import { createLoginThrottle } from "../session/login-throttle.ts";
import { createSessionStore } from "../session/session-store.ts";

import type { LockReason } from "../../shared/schemas/auth.ts";
import type { IKdfParams } from "../crypto/kdf.ts";
import type { IStoreFiles } from "../features/setup/folder-state.ts";
import type { IClock } from "../lib/clock.ts";
import type { ILoginThrottle } from "../session/login-throttle.ts";
import type { ISessionStore, OpenStore } from "../session/session-store.ts";

/** Argon2id at the lowest useful cost, for tests only. */
export const TEST_KDF: IKdfParams = {
  memoryCost: 1024,
  timeCost: 1,
  parallelism: 1,
};

/** The project's migrations. */
export const MIGRATIONS = join(import.meta.dirname, "../../../drizzle");

/** The first admin every test folder gets. */
export const ADMIN = {
  username: "ana",
  displayName: "Ana Pérez",
  password: "correct horse battery",
} as const;

/** Opens `world`'s database the way the app does. */
export function openStoreOf(world: ITestWorld): OpenStore {
  return (key) =>
    openDatabase({
      file: world.files.databaseFile,
      key,
      migrationsFolder: MIGRATIONS,
    });
}

/** A clock tests move by hand. */
export interface IFakeClock extends IClock {
  advance: (ms: number) => void;
}

/** Creates a clock that starts at `start` and moves only on `advance`. */
export function fakeClock(start = "2026-12-14T10:00:00.000Z"): IFakeClock {
  let now = new Date(start).getTime();
  return {
    now: () => new Date(now),
    advance: (ms) => {
      now += ms;
    },
  };
}

/** One test's data folder, session and helpers. */
export interface ITestWorld {
  readonly dir: string;
  readonly files: IStoreFiles;
  readonly clock: IFakeClock;
  readonly session: ISessionStore;
  readonly throttle: ILoginThrottle;
  /** Lock reasons the session reported, in order. */
  readonly locks: LockReason[];
  /** How many times a service reported a sign-in. */
  readonly signIns: { count: number };
  readonly cleanup: () => Promise<void>;
}

/** Creates an empty data folder with a locked session. */
export async function createWorld(): Promise<ITestWorld> {
  const dir = await mkdtemp(join(tmpdir(), "spendfold-accounts-"));
  const locks: LockReason[] = [];
  const session = createSessionStore({
    onLock: (reason) => {
      locks.push(reason);
    },
  });
  const clock = fakeClock();
  return {
    dir,
    files: {
      databaseFile: join(dir, "spendfold.db"),
      keyringFile: join(dir, "keyring.json"),
    },
    clock,
    session,
    throttle: createLoginThrottle(clock),
    locks,
    signIns: { count: 0 },
    cleanup: async () => {
      session.lock("manual");
      await rm(dir, { recursive: true, force: true });
    },
  };
}

/**
 * Runs the setup wizard's service on `world` and returns the recovery key
 * (canonical text). The admin stays signed in.
 */
export async function setUpWorld(world: ITestWorld): Promise<string> {
  const setup = createSetupService({
    files: world.files,
    migrationsFolder: MIGRATIONS,
    session: world.session,
    clock: world.clock,
    kdf: TEST_KDF,
    pickGroups: () => [0, 6],
    onSignIn: () => {
      world.signIns.count += 1;
    },
  });
  const prepared = setup.prepare();
  const groups = prepared.recoveryKey.split("-");
  await setup.complete({
    currency: "USD",
    admin: { ...ADMIN },
    confirmation: [groups[0] ?? "", groups[6] ?? ""],
  });
  return normalizeRecoveryKey(prepared.recoveryKey) ?? "";
}
