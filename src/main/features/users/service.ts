import { AUDIT_ENTITIES } from "../../../shared/audit.ts";
import { formatRecoveryKey } from "../../../shared/recovery-key.ts";
import { wipe } from "../../crypto/data-key.ts";
import { KDF_PARAMS } from "../../crypto/kdf.ts";
import { changeKeyring, requireKeyring } from "../../crypto/keyring-file.ts";
import {
  deriveSealKey,
  openEntry,
  RECOVERY_AAD,
  sealWith,
  userAad,
  withoutUser,
  withUserEntry,
} from "../../crypto/keyring.ts";
import { generateRecoveryKey } from "../../crypto/recovery-key.ts";
import { AppError } from "../../lib/app-error.ts";
import { recordAudit } from "../audit/repository.ts";
import {
  countOtherActiveAdmins,
  findUserById,
  findUserByUsername,
  insertUser,
  listUsers,
  updateUser,
} from "./repository.ts";

import type {
  regenerateRecoveryKeySchema,
  userCreateSchema,
  userResetPasswordSchema,
  UserRow,
  userSetActiveSchema,
  userUpdateSchema,
} from "../../../shared/schemas/users.ts";
import type { z } from "../../../shared/zod.ts";
import type { IKdfParams } from "../../crypto/kdf.ts";
import type { ISealKey } from "../../crypto/keyring.ts";
import type { IClock } from "../../lib/clock.ts";
import type { ILoginThrottle } from "../../session/login-throttle.ts";
import type {
  ISessionStore,
  StoreExecutor,
} from "../../session/session-store.ts";

/** What {@link createUsersService} needs. */
export interface IUsersServiceDeps {
  readonly keyringFile: string;
  readonly session: ISessionStore;
  readonly throttle: ILoginThrottle;
  readonly clock: IClock;
  readonly kdf?: IKdfParams | undefined;
}

type Output<S extends z.ZodType> = z.output<S>;

/** User management (MASTERPLAN 4.5, `/users`); the router allows ADMIN only. */
export interface IUsersService {
  list: () => UserRow[];
  create: (input: Output<typeof userCreateSchema>) => Promise<UserRow>;
  update: (input: Output<typeof userUpdateSchema>) => UserRow;
  setActive: (input: Output<typeof userSetActiveSchema>) => Promise<UserRow>;
  resetPassword: (
    input: Output<typeof userResetPasswordSchema>
  ) => Promise<UserRow>;
  regenerateRecoveryKey: (
    input: Output<typeof regenerateRecoveryKeySchema>
  ) => Promise<{ recoveryKey: string }>;
}

/** Creates the users service. Electron-free. */
export function createUsersService(deps: IUsersServiceDeps): IUsersService {
  const kdf = deps.kdf ?? KDF_PARAMS;

  function actorId(): number {
    const user = deps.session.user();
    if (user === undefined) {
      throw new AppError("SESSION_LOCKED");
    }
    return user.id;
  }

  function requireUser(tx: StoreExecutor, id: number): UserRow {
    const row = findUserById(tx, id);
    if (row === undefined) {
      throw new AppError("VALIDATION_FAILED", {
        issues: [{ path: ["id"], code: "custom" }],
      });
    }
    return row;
  }

  /** The last active admin keeps the ADMIN role and stays active. */
  function guardLastAdmin(tx: StoreExecutor, row: UserRow): void {
    if (
      row.role === "ADMIN" &&
      row.isActive &&
      countOtherActiveAdmins(tx, row.id) === 0
    ) {
      throw new AppError("LAST_ADMIN");
    }
  }

  /**
   * Runs `change` in one transaction with an audit event and returns the
   * row afterwards. The event is about `entityId`, or the changed account
   * when `undefined`. `sealKey`, when given, is wiped whatever happens.
   */
  function write(
    entityId: number | null | undefined,
    entity: (typeof AUDIT_ENTITIES)[keyof typeof AUDIT_ENTITIES],
    action: "CREATE" | "UPDATE",
    change: (tx: StoreExecutor, now: string) => number,
    sealKey?: ISealKey
  ): UserRow {
    const actor = actorId();
    try {
      return deps.session.db().transaction((tx) => {
        const now = deps.clock.now().toISOString();
        const targetId = change(tx, now);
        recordAudit(tx, {
          userId: actor,
          action,
          entity,
          entityId: entityId === undefined ? targetId : entityId,
          at: now,
        });
        return requireUser(tx, targetId);
      });
    } finally {
      if (sealKey !== undefined) {
        wipe(sealKey.kek);
      }
    }
  }

  /** Wraps the data key for `row` and stores the entry. */
  function storeEntry(sealKey: ISealKey, id: number, username: string): void {
    const wrapped = sealWith(sealKey, deps.session.dataKey(), userAad(id));
    changeKeyring(deps.keyringFile, (keyring) =>
      withUserEntry(keyring, { userId: id, username, ...wrapped })
    );
  }

  function forbidSelf(id: number): void {
    if (id === actorId()) {
      throw new AppError("SELF_ACTION_FORBIDDEN");
    }
  }

  return {
    list: () => listUsers(deps.session.db()),

    create: async (input) => {
      if (findUserByUsername(deps.session.db(), input.username) !== undefined) {
        throw new AppError("USERNAME_TAKEN");
      }
      const sealKey = await deriveSealKey(input.temporaryPassword, kdf);
      return write(
        undefined,
        AUDIT_ENTITIES.user,
        "CREATE",
        (tx, now) => {
          const id = insertUser(tx, {
            username: input.username,
            displayName: input.displayName,
            role: input.role,
            mustChangePassword: true,
            now,
          });
          storeEntry(sealKey, id, input.username);
          return id;
        },
        sealKey
      );
    },

    update: (input) => {
      const updated = write(
        input.id,
        AUDIT_ENTITIES.user,
        "UPDATE",
        (tx, now) => {
          const row = requireUser(tx, input.id);
          if (input.role !== undefined && input.role !== "ADMIN") {
            guardLastAdmin(tx, row);
          }
          updateUser(
            tx,
            row.id,
            {
              ...(input.displayName === undefined
                ? {}
                : { displayName: input.displayName }),
              ...(input.role === undefined ? {} : { role: input.role }),
            },
            now
          );
          return row.id;
        }
      );
      if (updated.id === actorId()) {
        deps.session.update({
          displayName: updated.displayName,
          role: updated.role,
        });
      }
      return updated;
    },

    setActive: async (input) => {
      forbidSelf(input.id);
      if (!input.active) {
        return write(input.id, AUDIT_ENTITIES.user, "UPDATE", (tx, now) => {
          const row = requireUser(tx, input.id);
          guardLastAdmin(tx, row);
          updateUser(tx, row.id, { isActive: false }, now);
          // No entry, no sign-in (MASTERPLAN 4.5).
          changeKeyring(deps.keyringFile, (keyring) =>
            withoutUser(keyring, row.id)
          );
          return row.id;
        });
      }
      const sealKey = await deriveSealKey(input.temporaryPassword, kdf);
      return write(
        input.id,
        AUDIT_ENTITIES.user,
        "UPDATE",
        (tx, now) => {
          const row = requireUser(tx, input.id);
          updateUser(
            tx,
            row.id,
            { isActive: true, mustChangePassword: true },
            now
          );
          storeEntry(sealKey, row.id, row.username);
          return row.id;
        },
        sealKey
      );
    },

    resetPassword: async (input) => {
      forbidSelf(input.id);
      const sealKey = await deriveSealKey(input.temporaryPassword, kdf);
      return write(
        input.id,
        AUDIT_ENTITIES.userPassword,
        "UPDATE",
        (tx, now) => {
          const row = requireUser(tx, input.id);
          if (!row.isActive) {
            // An inactive account is reactivated, which also sets a password.
            throw new AppError("VALIDATION_FAILED", {
              issues: [{ path: ["id"], code: "custom" }],
            });
          }
          updateUser(tx, row.id, { mustChangePassword: true }, now);
          storeEntry(sealKey, row.id, row.username);
          return row.id;
        },
        sealKey
      );
    },

    regenerateRecoveryKey: (input) =>
      deps.throttle.attempt(async () => {
        const actor = actorId();
        const entry = requireKeyring(deps.keyringFile).users.find(
          (candidate) => candidate.userId === actor
        );
        const check =
          entry === undefined
            ? undefined
            : await openEntry(entry, input.currentPassword, userAad(actor));
        if (check === undefined) {
          throw new AppError("AUTH_INVALID_CREDENTIALS");
        }
        wipe(check);
        const recovery = generateRecoveryKey();
        try {
          const sealKey = await deriveSealKey(recovery.bytes, kdf);
          write(
            null,
            AUDIT_ENTITIES.recoveryKey,
            "UPDATE",
            () => {
              const wrapped = sealWith(
                sealKey,
                deps.session.dataKey(),
                RECOVERY_AAD
              );
              changeKeyring(deps.keyringFile, (keyring) => ({
                ...keyring,
                recovery: wrapped,
              }));
              return actor;
            },
            sealKey
          );
          return { recoveryKey: formatRecoveryKey(recovery.text) };
        } finally {
          wipe(recovery.bytes);
        }
      }),
  };
}
