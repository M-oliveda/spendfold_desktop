import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ERROR_CODES } from "../../../shared/errors.ts";
import {
  formatRecoveryKey,
  normalizeRecoveryKey,
} from "../../../shared/recovery-key.ts";
import { readKeyring, writeKeyring } from "../../crypto/keyring.ts";
import { auditEvents, settings } from "../../db/schema.ts";
import {
  ADMIN,
  createWorld,
  openStoreOf,
  setUpWorld,
  TEST_KDF,
} from "../../test/accounts.ts";
import { createAuthService } from "../auth/service.ts";
import { readAutoLockMinutes } from "../settings/repository.ts";
import { createUsersHandlers } from "./handlers.ts";
import { createUsersService } from "./service.ts";

import type { ITestWorld } from "../../test/accounts.ts";
import type { IAuthService } from "../auth/service.ts";
import type { IUsersService } from "./service.ts";

const TEMPORARY = "temporary password 1";

let world: ITestWorld;
let usersService: IUsersService;
let auth: IAuthService;

function createService(withKdf = true): IUsersService {
  return createUsersService({
    keyringFile: world.files.keyringFile,
    session: world.session,
    throttle: world.throttle,
    clock: world.clock,
    ...(withKdf ? { kdf: TEST_KDF } : {}),
  });
}

beforeEach(async () => {
  world = await createWorld();
  await setUpWorld(world);
  usersService = createService();
  auth = createAuthService({
    files: world.files,
    openStore: openStoreOf(world),
    session: world.session,
    throttle: world.throttle,
    clock: world.clock,
    kdf: TEST_KDF,
    onSignIn: () => undefined,
  });
});

afterEach(async () => {
  await world.cleanup();
});

function keyringUsers(): string[] {
  return (readKeyring(world.files.keyringFile)?.users ?? []).map(
    (entry) => entry.username
  );
}

async function create(
  username: string,
  role: "ADMIN" | "EDITOR" | "VIEWER" = "EDITOR"
): Promise<number> {
  const row = await usersService.create({
    username,
    displayName: username.toUpperCase(),
    role,
    temporaryPassword: TEMPORARY,
  });
  return row.id;
}

/** Signs in as someone else, then back as ana. */
async function signInAs(username: string, password: string): Promise<void> {
  world.session.lock("manual");
  world.clock.advance(60_000);
  await auth.signIn({ username, password });
}

describe("list and create", () => {
  it("creates an account with a temporary password and an entry", async () => {
    world.clock.advance(1000);
    const row = await usersService.create({
      username: "bo",
      displayName: "Bo",
      role: "VIEWER",
      temporaryPassword: TEMPORARY,
    });
    expect(row).toMatchObject({
      id: 2,
      username: "bo",
      role: "VIEWER",
      isActive: true,
      mustChangePassword: true,
      lastLoginAt: null,
    });
    expect(usersService.list().map((user) => user.username)).toStrictEqual([
      "ana",
      "bo",
    ]);
    expect(keyringUsers()).toStrictEqual(["ana", "bo"]);
    await signInAs("bo", TEMPORARY);
    expect(world.session.current()).toMatchObject({
      role: "VIEWER",
      mustChangePassword: true,
    });
  });

  it("refuses a username in use", async () => {
    await create("bo");
    await expect(create("bo")).rejects.toMatchObject({
      code: ERROR_CODES.USERNAME_TAKEN,
    });
  });

  it("audits who did it", async () => {
    const id = await create("bo");
    const events = world.session.db().select().from(auditEvents).all();
    expect(events.at(-1)).toMatchObject({
      userId: 1,
      action: "CREATE",
      entity: "user",
      entityId: id,
    });
  });

  it("uses the production cost by default", async () => {
    const row = await createService(false).create({
      username: "cy",
      displayName: "Cy",
      role: "VIEWER",
      temporaryPassword: TEMPORARY,
    });
    const entry = readKeyring(world.files.keyringFile)?.users.find(
      (candidate) => candidate.userId === row.id
    );
    expect(entry?.kdf.memoryCost).toBe(65_536);
  });
});

describe("update", () => {
  it("changes the name and role", async () => {
    const id = await create("bo");
    expect(
      usersService.update({ id, displayName: "Bo B.", role: "ADMIN" })
    ).toMatchObject({ displayName: "Bo B.", role: "ADMIN" });
    expect(usersService.update({ id, role: "VIEWER" }).role).toBe("VIEWER");
  });

  it("keeps the session in step when admins change themselves", async () => {
    await create("bo", "ADMIN");
    usersService.update({ id: 1, displayName: "Ana P.", role: "EDITOR" });
    expect(world.session.user()).toMatchObject({
      displayName: "Ana P.",
      role: "EDITOR",
    });
  });

  it("never demotes the last active admin", () => {
    expect(() => usersService.update({ id: 1, role: "EDITOR" })).toThrow(
      expect.objectContaining({ code: ERROR_CODES.LAST_ADMIN })
    );
    expect(usersService.update({ id: 1, role: "ADMIN" }).role).toBe("ADMIN");
  });

  it("refuses an unknown account", () => {
    expect(() => usersService.update({ id: 99, displayName: "X" })).toThrow(
      expect.objectContaining({ code: ERROR_CODES.VALIDATION_FAILED })
    );
  });
});

describe("setActive", () => {
  it("deactivates an account and removes its entry", async () => {
    const id = await create("bo");
    expect((await usersService.setActive({ id, active: false })).isActive).toBe(
      false
    );
    expect(keyringUsers()).toStrictEqual(["ana"]);
    await expect(signInAs("bo", TEMPORARY)).rejects.toMatchObject({
      code: ERROR_CODES.AUTH_INVALID_CREDENTIALS,
    });
  });

  it("reactivates with a new temporary password", async () => {
    const id = await create("bo");
    await usersService.setActive({ id, active: false });
    const row = await usersService.setActive({
      id,
      active: true,
      temporaryPassword: "another temporary 2",
    });
    expect(row).toMatchObject({ isActive: true, mustChangePassword: true });
    await signInAs("bo", "another temporary 2");
    expect(world.session.user()?.username).toBe("bo");
  });

  it("never deactivates yourself", async () => {
    await expect(
      usersService.setActive({ id: 1, active: false })
    ).rejects.toMatchObject({ code: ERROR_CODES.SELF_ACTION_FORBIDDEN });
  });

  it("deactivates another admin while one remains", async () => {
    const id = await create("bo", "ADMIN");
    await expect(
      usersService.setActive({ id, active: false })
    ).resolves.toMatchObject({ isActive: false });
  });

  it("guards the last admin against another admin", async () => {
    const id = await create("bo", "ADMIN");
    await usersService.setActive({ id, active: false });
    // ana is now the only active admin; demoting through bo is impossible,
    // so check the guard directly through a second admin session.
    await usersService.setActive({
      id,
      active: true,
      temporaryPassword: TEMPORARY,
    });
    await signInAs("bo", TEMPORARY);
    usersService.update({ id, role: "EDITOR" });
    await expect(
      usersService.setActive({ id: 1, active: false })
    ).rejects.toMatchObject({ code: ERROR_CODES.LAST_ADMIN });
  });
});

describe("resetPassword", () => {
  it("sets a temporary password to change at next sign-in", async () => {
    const id = await create("bo");
    await auth
      .signIn({ username: "bo", password: TEMPORARY })
      .catch(() => undefined);
    await signInAs("ana", ADMIN.password);
    const row = await usersService.resetPassword({
      id,
      temporaryPassword: "reset password 3",
    });
    expect(row.mustChangePassword).toBe(true);
    const events = world.session.db().select().from(auditEvents).all();
    expect(events.at(-1)).toMatchObject({
      action: "UPDATE",
      entity: "user_password",
      entityId: id,
    });
    await signInAs("bo", "reset password 3");
    expect(world.session.user()?.username).toBe("bo");
  });

  it("refuses yourself and an inactive account", async () => {
    await expect(
      usersService.resetPassword({ id: 1, temporaryPassword: TEMPORARY })
    ).rejects.toMatchObject({ code: ERROR_CODES.SELF_ACTION_FORBIDDEN });
    const id = await create("bo");
    await usersService.setActive({ id, active: false });
    await expect(
      usersService.resetPassword({ id, temporaryPassword: TEMPORARY })
    ).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION_FAILED });
  });
});

describe("regenerateRecoveryKey", () => {
  it("replaces the recovery key after checking the password", async () => {
    const before = readKeyring(world.files.keyringFile)?.recovery;
    const { recoveryKey } = await usersService.regenerateRecoveryKey({
      currentPassword: ADMIN.password,
    });
    const normalized = normalizeRecoveryKey(recoveryKey) ?? "";
    expect(formatRecoveryKey(normalized)).toBe(recoveryKey);
    expect(readKeyring(world.files.keyringFile)?.recovery).not.toStrictEqual(
      before
    );
    const events = world.session.db().select().from(auditEvents).all();
    expect(events.at(-1)).toMatchObject({
      action: "UPDATE",
      entity: "recovery_key",
      entityId: null,
    });
    world.session.lock("manual");
    await expect(
      auth.recover({
        recoveryKey: normalized,
        username: "ana",
        newPassword: "after a new key 4",
      })
    ).resolves.toMatchObject({ id: 1 });
  });

  it("refuses a wrong password or a missing entry", async () => {
    await expect(
      usersService.regenerateRecoveryKey({ currentPassword: "wrong" })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
    world.clock.advance(60_000);
    const keyring = readKeyring(world.files.keyringFile);
    if (keyring === undefined) {
      throw new Error("no keyring");
    }
    writeKeyring(world.files.keyringFile, { ...keyring, users: [] });
    await expect(
      usersService.regenerateRecoveryKey({ currentPassword: ADMIN.password })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID_CREDENTIALS });
  });
});

describe("handlers and locked sessions", () => {
  it("route every channel and refuse without a session", async () => {
    const handlers = createUsersHandlers(usersService);
    const context = {
      correlationId: "c",
      logger: undefined as never,
      session: null,
    };
    const row = await handlers["users:create"](
      {
        username: "bo",
        displayName: "Bo",
        role: "EDITOR",
        temporaryPassword: TEMPORARY,
      },
      context
    );
    expect(handlers["users:list"](undefined, context)).toHaveLength(2);
    expect(
      handlers["users:update"]({ id: row.id, displayName: "B" }, context)
    ).toMatchObject({ displayName: "B" });
    await expect(
      handlers["users:resetPassword"](
        { id: row.id, temporaryPassword: TEMPORARY },
        context
      )
    ).resolves.toMatchObject({ id: row.id });
    await expect(
      handlers["users:setActive"]({ id: row.id, active: false }, context)
    ).resolves.toMatchObject({ isActive: false });
    await expect(
      handlers["users:regenerateRecoveryKey"](
        { currentPassword: ADMIN.password },
        context
      )
    ).resolves.toHaveProperty("recoveryKey");
    expect(readAutoLockMinutes(world.session.db())).toBe(15);
    world.session.db().update(settings).set({ autoLockMinutes: null }).run();
    expect(readAutoLockMinutes(world.session.db())).toBeNull();
    world.session.db().delete(settings).run();
    expect(readAutoLockMinutes(world.session.db())).toBeNull();

    world.session.lock("manual");
    expect(() => handlers["users:list"](undefined, context)).toThrow(
      expect.objectContaining({ code: ERROR_CODES.SESSION_LOCKED })
    );
    expect(() =>
      handlers["users:update"]({ id: 1, displayName: "X" }, context)
    ).toThrow(expect.objectContaining({ code: ERROR_CODES.SESSION_LOCKED }));
  });
});
