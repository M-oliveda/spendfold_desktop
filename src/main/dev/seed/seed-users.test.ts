import { readdir, readFile, rm, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ERROR_CODES } from "../../../shared/errors.ts";
import { readKeyring } from "../../crypto/keyring.ts";
import { openDatabase } from "../../db/client.ts";
import { createAuthService } from "../../features/auth/service.ts";
import { readFolderState } from "../../features/setup/folder-state.ts";
import { listUsers } from "../../features/users/repository.ts";
import { createLoginThrottle } from "../../session/login-throttle.ts";
import { createSessionStore } from "../../session/session-store.ts";
import { fakeClock, MIGRATIONS, TEST_KDF } from "../../test/accounts.ts";
import { runSeed } from "./run-seed.ts";

import type { ISeedOptions } from "./options.ts";

// The users step on a real folder (MASTERPLAN 8.1 "Tests"), with the
// test-only Argon2id cost.
const PASSWORD = "seed password for tests";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "spendfold-seed-users-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function options(): ISeedOptions {
  return {
    dataDir: join(root, "data"),
    password: PASSWORD,
    reset: false,
    currency: "JPY",
    anchor: "2026-12-10",
  };
}

describe("seed users", () => {
  it("builds a folder the app opens at the lock screen", async () => {
    const clock = fakeClock();
    const summary = await runSeed(options(), {
      clock,
      kdf: TEST_KDF,
      scale: 0.01,
    });
    const dir = join(root, "data");
    const files = {
      databaseFile: join(dir, "spendfold.db"),
      keyringFile: join(dir, "keyring.json"),
    };
    expect(summary.counts).toMatchObject({
      users: 5,
      families: 8,
      classes: 30,
    });
    expect(readFolderState(files)).toBe("locked");
    expect(
      readKeyring(files.keyringFile)?.users.map((e) => e.username)
    ).toStrictEqual(["admin", "editor", "viewer", "newhire"]);

    const session = createSessionStore({ onLock: () => undefined });
    const auth = createAuthService({
      files,
      openStore: (key) =>
        openDatabase({
          file: files.databaseFile,
          key,
          migrationsFolder: MIGRATIONS,
        }),
      session,
      throttle: createLoginThrottle(clock),
      clock,
      kdf: TEST_KDF,
      onSignIn: () => undefined,
    });
    for (const username of ["admin", "editor", "viewer"]) {
      clock.advance(60_000);
      await expect(
        auth.signIn({ username, password: PASSWORD })
      ).resolves.toMatchObject({ username, mustChangePassword: false });
    }
    clock.advance(60_000);
    await expect(
      auth.signIn({ username: "newhire", password: PASSWORD })
    ).resolves.toMatchObject({ mustChangePassword: true });
    clock.advance(60_000);
    await expect(
      auth.signIn({ username: "former", password: PASSWORD })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });

    clock.advance(60_000);
    await auth.signIn({ username: "admin", password: PASSWORD });
    expect(
      listUsers(session.db()).map((row) => [
        row.username,
        row.role,
        row.isActive,
      ])
    ).toStrictEqual([
      ["admin", "ADMIN", true],
      ["editor", "EDITOR", true],
      ["former", "VIEWER", false],
      ["newhire", "EDITOR", true],
      ["viewer", "VIEWER", true],
    ]);
    session.lock("manual");
  });

  it("never writes the password to the folder or the summary", async () => {
    const summary = await runSeed(options(), {
      clock: fakeClock(),
      kdf: TEST_KDF,
      scale: 0.01,
    });
    const dir = join(root, "data");
    const logs = await readdir(join(dir, "logs"));
    const contents = await Promise.all([
      readFile(join(dir, "keyring.json"), "utf8"),
      readFile(join(dir, "seed-manifest.json"), "utf8"),
      ...logs.map((name) => readFile(join(dir, "logs", name), "utf8")),
    ]);
    expect([JSON.stringify(summary), ...contents].join("")).not.toContain(
      PASSWORD
    );
  });

  it("leaves nothing behind when the folder cannot be built", async () => {
    await expect(
      runSeed(options(), {
        clock: fakeClock(),
        kdf: { memoryCost: 0, timeCost: 0, parallelism: 0 },
      })
    ).rejects.toThrow();
    expect(await readdir(root)).toStrictEqual([]);
  });
});
