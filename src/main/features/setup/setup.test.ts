import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ERROR_CODES } from "../../../shared/errors.ts";
import { RECOVERY_KEY_GROUP_COUNT } from "../../../shared/recovery-key.ts";
import { createDataKey } from "../../crypto/data-key.ts";
import { readKeyring } from "../../crypto/keyring.ts";
import { openDatabase } from "../../db/client.ts";
import { auditEvents, settings } from "../../db/schema.ts";
import {
  ADMIN,
  createWorld,
  MIGRATIONS,
  setUpWorld,
  TEST_KDF,
} from "../../test/accounts.ts";
import {
  partialFiles,
  readFolderState,
  removePartialFiles,
} from "./folder-state.ts";
import { createSetupHandlers } from "./handlers.ts";
import { createInitialData } from "./initial-data.ts";
import { createSetupService, pickRandomGroups } from "./service.ts";

import type { ITestWorld } from "../../test/accounts.ts";

let world: ITestWorld;

beforeEach(async () => {
  world = await createWorld();
});

afterEach(async () => {
  await world.cleanup();
});

function service(): ReturnType<typeof createSetupService> {
  return createSetupService({
    files: world.files,
    migrationsFolder: MIGRATIONS,
    session: world.session,
    clock: world.clock,
    kdf: TEST_KDF,
    pickGroups: () => [1, 3],
    onSignIn: () => {
      world.signIns.count += 1;
    },
  });
}

function groupsOf(key: string): string[] {
  return key.split("-");
}

describe("readFolderState", () => {
  it("tells a first run, a set-up folder and an incomplete one apart", async () => {
    expect(readFolderState(world.files)).toBe("setup");
    await writeFile(world.files.databaseFile, "x");
    expect(readFolderState(world.files)).toBe("incomplete");
    await writeFile(world.files.keyringFile, "x");
    expect(readFolderState(world.files)).toBe("locked");
    await writeFile(world.files.databaseFile, "");
    const onlyKeyring = { ...world.files, databaseFile: join(world.dir, "no") };
    expect(readFolderState(onlyKeyring)).toBe("incomplete");
  });

  it("removes only the partial files", async () => {
    const partial = partialFiles(world.files);
    await writeFile(partial.databaseFile, "x");
    await writeFile(`${partial.keyringFile}.tmp`, "x");
    await writeFile(world.files.databaseFile, "keep");
    removePartialFiles(world.files);
    expect(existsSync(partial.databaseFile)).toBe(false);
    expect(existsSync(`${partial.keyringFile}.tmp`)).toBe(false);
    expect(await readFile(world.files.databaseFile, "utf8")).toBe("keep");
  });
});

describe("pickRandomGroups", () => {
  it("picks two different groups in order", () => {
    for (let run = 0; run < 200; run += 1) {
      const [first, second] = pickRandomGroups();
      expect(first).toBeGreaterThanOrEqual(0);
      expect(second).toBeLessThan(RECOVERY_KEY_GROUP_COUNT);
      expect(first).toBeLessThan(second);
    }
  });
});

describe("setup service", () => {
  it("prepares a recovery key without writing anything", () => {
    const prepared = service().prepare();
    expect(prepared.recoveryKey).toMatch(
      /^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{2}$/u
    );
    expect(prepared.confirmGroups).toStrictEqual([1, 3]);
    expect(readFolderState(world.files)).toBe("setup");
  });

  it("gives a new key each time it is prepared again", () => {
    const setup = service();
    expect(setup.prepare().recoveryKey).not.toBe(setup.prepare().recoveryKey);
  });

  it("builds the folder, signs the admin in and audits it", async () => {
    const setup = service();
    const prepared = setup.prepare();
    const groups = groupsOf(prepared.recoveryKey);
    const user = await setup.complete({
      currency: "JPY",
      admin: { ...ADMIN },
      // Typed in lowercase, with a look-alike letter: still accepted.
      confirmation: [
        (groups[1] ?? "").toLowerCase(),
        (groups[3] ?? "").replaceAll("0", "O"),
      ],
    });
    expect(user).toStrictEqual({
      id: 1,
      username: "ana",
      displayName: "Ana Pérez",
      role: "ADMIN",
      mustChangePassword: false,
    });
    expect(world.session.user()).toStrictEqual(user);
    expect(world.signIns.count).toBe(1);
    expect(readFolderState(world.files)).toBe("locked");
    expect(existsSync(partialFiles(world.files).databaseFile)).toBe(false);

    const keyring = readKeyring(world.files.keyringFile);
    expect(keyring?.users.map((entry) => entry.username)).toStrictEqual([
      "ana",
    ]);
    const db = world.session.db();
    expect(db.select().from(settings).get()).toMatchObject({
      currency: "JPY",
      reportTitle: "Spendfold",
      autoLockMinutes: 15,
    });
    expect(db.select().from(auditEvents).all()).toMatchObject([
      { userId: 1, action: "CREATE", entity: "user", entityId: 1 },
    ]);
    // The file is encrypted: the password is nowhere in it.
    const bytes = await readFile(world.files.databaseFile);
    expect(bytes.includes(Buffer.from("SQLite format 3"))).toBe(false);
  });

  it("refuses a wrong confirmation and names the wrong group", async () => {
    const setup = service();
    const groups = groupsOf(setup.prepare().recoveryKey);
    await expect(
      setup.complete({
        currency: "USD",
        admin: { ...ADMIN },
        confirmation: [groups[1] ?? "", "ZZZZ"],
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.VALIDATION_FAILED,
      issues: [{ path: ["confirmation", 1], code: "custom" }],
    });
    expect(readFolderState(world.files)).toBe("setup");
  });

  it("refuses to complete before prepare", async () => {
    await expect(
      service().complete({
        currency: "USD",
        admin: { ...ADMIN },
        confirmation: ["AAAA", "BBBB"],
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION_FAILED });
  });

  it("refuses to run again once the folder is set up", async () => {
    await setUpWorld(world);
    expect(() => service().prepare()).toThrow(
      expect.objectContaining({ code: ERROR_CODES.SETUP_ALREADY_DONE })
    );
    world.session.lock("manual");
    expect(() => service().prepare()).toThrow(
      expect.objectContaining({ code: ERROR_CODES.SETUP_ALREADY_DONE })
    );
    await expect(
      service().complete({
        currency: "USD",
        admin: { ...ADMIN },
        confirmation: ["AAAA", "BBBB"],
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.SETUP_ALREADY_DONE });
  });

  it("uses random groups and the production cost by default", async () => {
    const setup = createSetupService({
      files: world.files,
      migrationsFolder: MIGRATIONS,
      session: world.session,
      clock: world.clock,
      onSignIn: () => undefined,
    });
    const prepared = setup.prepare();
    const [first, second] = prepared.confirmGroups;
    expect(first).toBeLessThan(second);
    const groups = groupsOf(prepared.recoveryKey);
    await setup.complete({
      currency: "USD",
      admin: { ...ADMIN },
      confirmation: [groups[first] ?? "", groups[second] ?? ""],
    });
    expect(readKeyring(world.files.keyringFile)?.users[0]?.kdf.memoryCost).toBe(
      65_536
    );
  });

  it("routes the setup channels", async () => {
    const handlers = createSetupHandlers(service());
    const context = {
      correlationId: "c",
      logger: undefined as never,
      session: null,
    };
    const prepared = await handlers["setup:prepare"](undefined, context);
    const groups = groupsOf(prepared.recoveryKey);
    await expect(
      handlers["setup:complete"](
        {
          currency: "USD",
          admin: { ...ADMIN },
          confirmation: [groups[1] ?? "", groups[3] ?? ""],
        },
        context
      )
    ).resolves.toMatchObject({ username: "ana" });
  });
});

describe("createInitialData", () => {
  function input(
    overrides: Partial<Parameters<typeof createInitialData>[0]> = {}
  ): Parameters<typeof createInitialData>[0] {
    return {
      files: world.files,
      migrationsFolder: MIGRATIONS,
      currency: "USD",
      admin: ADMIN,
      dek: createDataKey(),
      recoveryKey: new Uint8Array(16),
      clock: world.clock,
      kdf: TEST_KDF,
      ...overrides,
    };
  }

  it("leaves the folder empty when the database cannot be built", async () => {
    await expect(
      createInitialData(input({ migrationsFolder: join(world.dir, "none") }))
    ).rejects.toMatchObject({ code: ERROR_CODES.STORAGE_MIGRATION_FAILED });
    expect(readFolderState(world.files)).toBe("setup");
    expect(existsSync(partialFiles(world.files).databaseFile)).toBe(false);
  });

  it("moves the database back when the keyring cannot be put in place", async () => {
    // A non-empty folder where the keyring should go: the rename fails.
    await mkdir(join(world.files.keyringFile, "blocker"), { recursive: true });
    await expect(createInitialData(input())).rejects.toThrow();
    expect(existsSync(world.files.databaseFile)).toBe(false);
    expect(existsSync(partialFiles(world.files).databaseFile)).toBe(false);
  });

  it("writes a folder the data key opens, using the production cost by default", async () => {
    const dek = createDataKey();
    const { kdf: _ignored, ...rest } = input({ dek });
    const created = await createInitialData(rest);
    created.handle.close();
    expect(readKeyring(world.files.keyringFile)?.recovery.kdf.memoryCost).toBe(
      65_536
    );
    const handle = openDatabase({
      file: world.files.databaseFile,
      key: dek,
      migrationsFolder: MIGRATIONS,
    });
    handle.close();
  });
});
