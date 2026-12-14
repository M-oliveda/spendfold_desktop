import { rm, writeFile } from "node:fs/promises";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ERROR_CODES } from "../../../shared/errors.ts";
import { readKeyring, writeKeyring } from "../../crypto/keyring.ts";
import { auditEvents, users } from "../../db/schema.ts";
import {
  ADMIN,
  createWorld,
  openStoreOf,
  setUpWorld,
  TEST_KDF,
} from "../../test/accounts.ts";
import { createUsersService } from "../users/service.ts";
import { createAuthHandlers } from "./handlers.ts";
import { createAuthService } from "./service.ts";

import type { ITestWorld } from "../../test/accounts.ts";
import type { IAuthService } from "./service.ts";

let world: ITestWorld;
let auth: IAuthService;
let recoveryKey: string;

const NEW_PASSWORD = "a brand new passphrase";

function createAuth(
  overrides: { kdf?: typeof TEST_KDF | undefined } = {}
): IAuthService {
  return createAuthService({
    files: world.files,
    openStore: openStoreOf(world),
    session: world.session,
    throttle: world.throttle,
    clock: world.clock,
    onSignIn: () => {
      world.signIns.count += 1;
    },
    ...(!("kdf" in overrides)
      ? { kdf: TEST_KDF }
      : overrides.kdf === undefined
        ? {}
        : { kdf: overrides.kdf }),
  });
}

beforeEach(async () => {
  world = await createWorld();
  auth = createAuth();
});

afterEach(async () => {
  await world.cleanup();
});

async function setUpAndLock(): Promise<void> {
  recoveryKey = await setUpWorld(world);
  world.session.lock("manual");
  world.signIns.count = 0;
}

/** Creates a second account (EDITOR) with a temporary password. */
async function addEditor(): Promise<number> {
  const row = await createUsersService({
    keyringFile: world.files.keyringFile,
    session: world.session,
    throttle: world.throttle,
    clock: world.clock,
    kdf: TEST_KDF,
  }).create({
    username: "bo",
    displayName: "Bo",
    role: "EDITOR",
    temporaryPassword: "temporary password 1",
  });
  return row.id;
}

describe("state", () => {
  it("follows the folder until someone signs in", async () => {
    expect(auth.state()).toStrictEqual({ status: "setup" });
    await setUpWorld(world);
    expect(auth.state()).toMatchObject({
      status: "unlocked",
      user: { username: "ana" },
    });
    world.session.lock("manual");
    expect(auth.state()).toStrictEqual({ status: "locked" });
    await rm(world.files.keyringFile);
    expect(auth.state()).toStrictEqual({ status: "incomplete" });
  });
});

describe("signIn", () => {
  beforeEach(setUpAndLock);

  it("unlocks with the right password and records the sign-in", async () => {
    world.clock.advance(60_000);
    const user = await auth.signIn({
      username: "ana",
      password: ADMIN.password,
    });
    expect(user).toMatchObject({ id: 1, role: "ADMIN" });
    expect(world.session.current()).toStrictEqual({
      userId: 1,
      role: "ADMIN",
      mustChangePassword: false,
    });
    expect(world.signIns.count).toBe(1);
    const db = world.session.db();
    expect(db.select().from(users).get()?.lastLoginAt).toBe(
      world.clock.now().toISOString()
    );
    expect(
      db
        .select()
        .from(auditEvents)
        .all()
        .map((event) => event.action)
    ).toContain("LOGIN");
  });

  it.each([
    ["a wrong password", "ana", "not the password"],
    ["an unknown username", "nobody", ADMIN.password],
  ])("refuses %s the same way", async (_name, username, password) => {
    await expect(auth.signIn({ username, password })).rejects.toMatchObject({
      code: ERROR_CODES.AUTH_INVALID_CREDENTIALS,
    });
    expect(world.session.current()).toBeNull();
  });

  it("makes the next attempt wait after a failure", async () => {
    await expect(
      auth.signIn({ username: "ana", password: "wrong" })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
    await expect(
      auth.signIn({ username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({
      code: ERROR_CODES.AUTH_THROTTLED,
      params: { retryAfterSeconds: 1 },
    });
    world.clock.advance(1000);
    await expect(
      auth.signIn({ username: "ana", password: ADMIN.password })
    ).resolves.toMatchObject({ id: 1 });
  });

  it("refuses an inactive account even if its entry is still there", async () => {
    await auth.signIn({ username: "ana", password: ADMIN.password });
    world.session.db().update(users).set({ isActive: false }).run();
    world.session.lock("manual");
    await expect(
      auth.signIn({ username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
  });

  it("refuses an entry whose account no longer exists", async () => {
    const keyring = readKeyring(world.files.keyringFile);
    const [entry] = keyring?.users ?? [];
    if (keyring === undefined || entry === undefined) {
      throw new Error("no keyring");
    }
    // A copy of ana's entry claiming user 99: its AAD does not match.
    writeKeyring(world.files.keyringFile, {
      ...keyring,
      users: [...keyring.users, { ...entry, userId: 99, username: "ghost" }],
    });
    await expect(
      auth.signIn({ username: "ghost", password: ADMIN.password })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
  });

  it("reports a missing keyring", async () => {
    await rm(world.files.keyringFile);
    await expect(
      auth.signIn({ username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: ERROR_CODES.DATA_FOLDER_INCOMPLETE });
  });

  it("wipes the key when the database does not open", async () => {
    await writeFile(world.files.databaseFile, "not a database");
    await expect(
      auth.signIn({ username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: ERROR_CODES.STORAGE_OPEN_FAILED });
    expect(world.session.current()).toBeNull();
  });

  it("forces a temporary password to be changed", async () => {
    await auth.signIn({ username: "ana", password: ADMIN.password });
    await addEditor();
    world.session.lock("manual");
    const user = await auth.signIn({
      username: "bo",
      password: "temporary password 1",
    });
    expect(user.mustChangePassword).toBe(true);
    expect(world.session.current()?.mustChangePassword).toBe(true);
  });

  it("uses the production cost for decoy work by default", async () => {
    const productionAuth = createAuth({ kdf: undefined });
    await expect(
      productionAuth.signIn({ username: "nobody", password: "x" })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
  });
});

describe("recover", () => {
  beforeEach(setUpAndLock);

  it("resets an admin's password with the recovery key", async () => {
    const user = await auth.recover({
      recoveryKey,
      username: "ana",
      newPassword: NEW_PASSWORD,
    });
    expect(user).toMatchObject({ id: 1, mustChangePassword: false });
    expect(world.signIns.count).toBe(1);
    expect(
      world.session
        .db()
        .select()
        .from(auditEvents)
        .all()
        .map((event) => [event.action, event.entity])
    ).toEqual(
      expect.arrayContaining([
        ["UPDATE", "user_password"],
        ["LOGIN", "user"],
      ])
    );
    world.session.lock("manual");
    await expect(
      auth.signIn({ username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
    world.clock.advance(1000);
    await expect(
      auth.signIn({ username: "ana", password: NEW_PASSWORD })
    ).resolves.toMatchObject({ id: 1 });
  });

  it("clears a pending password change", async () => {
    await auth.signIn({ username: "ana", password: ADMIN.password });
    world.session.db().update(users).set({ mustChangePassword: true }).run();
    world.session.lock("manual");
    await expect(
      auth.recover({ recoveryKey, username: "ana", newPassword: NEW_PASSWORD })
    ).resolves.toMatchObject({ mustChangePassword: false });
  });

  it("refuses a wrong recovery key and counts it as a failure", async () => {
    const wrong = `${recoveryKey.slice(0, -1)}${recoveryKey.endsWith("0") ? "1" : "0"}`;
    await expect(
      auth.recover({
        recoveryKey: wrong,
        username: "ana",
        newPassword: NEW_PASSWORD,
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.RECOVERY_KEY_INVALID });
    await expect(
      auth.recover({ recoveryKey, username: "ana", newPassword: NEW_PASSWORD })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_THROTTLED });
  });

  it("resets only an active admin", async () => {
    await auth.signIn({ username: "ana", password: ADMIN.password });
    await addEditor();
    world.session.lock("manual");
    await expect(
      auth.recover({ recoveryKey, username: "bo", newPassword: NEW_PASSWORD })
    ).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN });
    await expect(
      auth.recover({
        recoveryKey,
        username: "nobody",
        newPassword: NEW_PASSWORD,
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
    expect(world.session.current()).toBeNull();
  });

  it("wipes the key when the new password cannot be derived", async () => {
    const broken = createAuth({
      kdf: { memoryCost: 0, timeCost: 0, parallelism: 0 },
    });
    await expect(
      broken.recover({
        recoveryKey,
        username: "ana",
        newPassword: NEW_PASSWORD,
      })
    ).rejects.toThrow();
    expect(world.session.current()).toBeNull();
  });
});

describe("changePassword", () => {
  beforeEach(async () => {
    await setUpWorld(world);
  });

  it("re-wraps the data key and clears the flag", async () => {
    world.session.update({ mustChangePassword: true });
    const user = await auth.changePassword({
      currentPassword: ADMIN.password,
      newPassword: NEW_PASSWORD,
    });
    expect(user.mustChangePassword).toBe(false);
    expect(world.session.current()?.mustChangePassword).toBe(false);
    world.session.lock("manual");
    await expect(
      auth.signIn({ username: "ana", password: NEW_PASSWORD })
    ).resolves.toMatchObject({ id: 1 });
  });

  it("refuses a wrong current password", async () => {
    await expect(
      auth.changePassword({
        currentPassword: "wrong",
        newPassword: NEW_PASSWORD,
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
  });

  it("refuses the username as the new password", async () => {
    await expect(
      auth.changePassword({
        currentPassword: ADMIN.password,
        newPassword: "ANA",
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.VALIDATION_FAILED,
      issues: [{ path: ["newPassword"], code: "custom" }],
    });
  });

  it("refuses when the account's entry is gone", async () => {
    const keyring = readKeyring(world.files.keyringFile);
    if (keyring === undefined) {
      throw new Error("no keyring");
    }
    writeKeyring(world.files.keyringFile, { ...keyring, users: [] });
    await expect(
      auth.changePassword({
        currentPassword: ADMIN.password,
        newPassword: NEW_PASSWORD,
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
  });

  it("needs a session", async () => {
    world.session.lock("manual");
    await expect(
      auth.changePassword({
        currentPassword: ADMIN.password,
        newPassword: NEW_PASSWORD,
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.SESSION_LOCKED });
  });
});

describe("handlers", () => {
  it("route each channel to the service and report activity", async () => {
    await setUpWorld(world);
    let touches = 0;
    const handlers = createAuthHandlers(auth, () => {
      touches += 1;
    });
    const context = {
      correlationId: "c",
      logger: undefined as never,
      session: null,
    };
    expect(handlers["session:touch"](undefined, context)).toBeNull();
    expect(touches).toBe(1);
    expect(handlers["session:getState"](undefined, context)).toMatchObject({
      status: "unlocked",
    });
    expect(handlers["auth:lock"](undefined, context)).toBeNull();
    expect(world.locks).toStrictEqual(["manual"]);
    await expect(
      handlers["auth:signIn"](
        { username: "ana", password: ADMIN.password },
        context
      )
    ).resolves.toMatchObject({ id: 1 });
    await expect(
      handlers["auth:changePassword"](
        { currentPassword: ADMIN.password, newPassword: NEW_PASSWORD },
        context
      )
    ).resolves.toMatchObject({ id: 1 });
    world.session.lock("manual");
    await expect(
      handlers["auth:recover"](
        { recoveryKey: "0", username: "ana", newPassword: NEW_PASSWORD },
        context
      )
    ).rejects.toThrow();
  });
});
