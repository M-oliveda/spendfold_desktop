import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN,
  createWorld,
  MIGRATIONS,
  setUpWorld,
} from "../test/accounts.ts";
import { CALL_CONTEXT } from "../test/catalog.ts";
import { createAccountHandlers } from "./compose-handlers.ts";

import type { ITestWorld } from "../test/accounts.ts";

let world: ITestWorld;

beforeEach(async () => {
  world = await createWorld();
  await setUpWorld(world);
});

afterEach(async () => {
  await world.cleanup();
});

describe("createAccountHandlers", () => {
  it("serves setup, sign-in and accounts on the data folder", async () => {
    const onSignIn = vi.fn();
    const onActivity = vi.fn();
    const handlers = createAccountHandlers({
      files: world.files,
      migrationsFolder: MIGRATIONS,
      session: world.session,
      throttle: world.throttle,
      clock: world.clock,
      onSignIn,
      onActivity,
    });
    world.session.lock("manual");
    await handlers["auth:signIn"](
      { username: ADMIN.username, password: ADMIN.password },
      CALL_CONTEXT
    );
    expect(onSignIn).toHaveBeenCalledOnce();
    expect(
      (await handlers["users:list"](undefined, CALL_CONTEXT)).map(
        (user) => user.username
      )
    ).toStrictEqual(["ana"]);
    await handlers["session:touch"](undefined, CALL_CONTEXT);
    expect(onActivity).toHaveBeenCalledOnce();
    await expect(
      Promise.resolve().then(() =>
        handlers["setup:prepare"](undefined, CALL_CONTEXT)
      )
    ).rejects.toMatchObject({ code: "SPF-3008" });
  });
});
