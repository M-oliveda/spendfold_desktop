import { join } from "node:path";

import { createDataKey, wipe } from "../../../crypto/data-key.ts";
import { generateRecoveryKey } from "../../../crypto/recovery-key.ts";
import { createInitialData } from "../../../features/setup/initial-data.ts";
import { updateUser } from "../../../features/users/repository.ts";
import { createUsersService } from "../../../features/users/service.ts";
import { createLoginThrottle } from "../../../session/login-throttle.ts";
import { createSessionStore } from "../../../session/session-store.ts";

import type { Role } from "../../../../shared/roles.ts";
import type { ISeedContext } from "../run-seed.ts";

/** The project's migrations; the seed runs from the repository only. */
const MIGRATIONS = join(import.meta.dirname, "../../../../../drizzle");

/** The seeded accounts after `admin` (MASTERPLAN 8.1 "Users"). */
const OTHER_USERS: readonly {
  readonly username: string;
  readonly displayName: string;
  readonly role: Role;
  readonly mustChangePassword: boolean;
  readonly active: boolean;
}[] = [
  {
    username: "editor",
    displayName: "Elena Editor",
    role: "EDITOR",
    mustChangePassword: false,
    active: true,
  },
  {
    username: "viewer",
    displayName: "Víctor Viewer",
    role: "VIEWER",
    mustChangePassword: false,
    active: true,
  },
  {
    username: "newhire",
    displayName: "Nora Newhire",
    role: "EDITOR",
    mustChangePassword: true,
    active: true,
  },
  {
    username: "former",
    displayName: "Félix Former",
    role: "VIEWER",
    mustChangePassword: false,
    active: false,
  },
];

/**
 * The users step (MASTERPLAN 8.1): the setup service builds the folder with
 * `admin` exactly as the wizard does, then the users service, acting as
 * `admin`, adds the other accounts. Every keyring entry uses
 * `SPENDFOLD_SEED_PASSWORD`; `former` is inactive, so it has none. The
 * recovery key is generated and wiped, never printed or stored: an admin
 * can issue a new one from `/users`.
 */
export async function seedUsers(context: ISeedContext): Promise<void> {
  const { options, clock } = context;
  const dek = createDataKey();
  const recovery = generateRecoveryKey();
  const files = {
    databaseFile: join(context.dir, "spendfold.db"),
    keyringFile: join(context.dir, "keyring.json"),
  };
  let created;
  try {
    created = await createInitialData({
      files,
      migrationsFolder: MIGRATIONS,
      currency: options.currency,
      admin: {
        username: "admin",
        displayName: "Ada Admin",
        password: options.password,
      },
      dek,
      recoveryKey: recovery.bytes,
      clock,
      kdf: context.kdf,
    });
  } catch (error) {
    wipe(dek);
    throw error;
  } finally {
    wipe(recovery.bytes);
  }

  const session = createSessionStore({ onLock: () => undefined });
  session.begin(created.user, created.handle, dek);
  try {
    const users = createUsersService({
      keyringFile: files.keyringFile,
      session,
      throttle: createLoginThrottle(clock),
      clock,
      kdf: context.kdf,
    });
    for (const user of OTHER_USERS) {
      const row = await users.create({
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        temporaryPassword: options.password,
      });
      if (!user.mustChangePassword) {
        updateUser(
          session.db(),
          row.id,
          { mustChangePassword: false },
          clock.now().toISOString()
        );
      }
      if (!user.active) {
        await users.setActive({ id: row.id, active: false });
      }
    }
    context.count("users", 1 + OTHER_USERS.length);
  } finally {
    session.lock("manual");
  }
}
