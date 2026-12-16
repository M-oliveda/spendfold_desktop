import { AUDIT_ENTITIES } from "../../../shared/audit.ts";
import { passwordMatchesUsername } from "../../../shared/schemas/auth.ts";
import { wipe } from "../../crypto/data-key.ts";
import { KDF_PARAMS } from "../../crypto/kdf.ts";
import { changeKeyring, requireKeyring } from "../../crypto/keyring-file.ts";
import {
  deriveSealKey,
  findUserEntry,
  openEntry,
  RECOVERY_AAD,
  sealWith,
  spendDecoyWork,
  userAad,
  withUserEntry,
} from "../../crypto/keyring.ts";
import { recoveryKeyBytes } from "../../crypto/recovery-key.ts";
import { AppError } from "../../lib/app-error.ts";
import { recordAudit } from "../audit/repository.ts";
import { readFolderState } from "../setup/folder-state.ts";
import {
  findUserById,
  findUserByUsername,
  updateUser,
} from "../users/repository.ts";
import { toSessionUser } from "../users/session-user.ts";

import type {
  changePasswordSchema,
  recoverSchema,
  SessionState,
  SessionUser,
  signInSchema,
} from "../../../shared/schemas/auth.ts";
import type { UserRow } from "../../../shared/schemas/users.ts";
import type { z } from "../../../shared/zod.ts";
import type { IKdfParams } from "../../crypto/kdf.ts";
import type { ISealKey } from "../../crypto/keyring.ts";
import type { IClock } from "../../lib/clock.ts";
import type { ILoginThrottle } from "../../session/login-throttle.ts";
import type {
  ISessionStore,
  IStoreHandle,
  OpenStore,
  StoreExecutor,
} from "../../session/session-store.ts";
import type { IStoreFiles } from "../setup/folder-state.ts";

/** What {@link createAuthService} needs. */
export interface IAuthServiceDeps {
  readonly files: IStoreFiles;
  /** Opens the database with an unwrapped key (`openDatabase` in the app). */
  readonly openStore: OpenStore;
  readonly session: ISessionStore;
  readonly throttle: ILoginThrottle;
  readonly clock: IClock;
  /** Argon2id cost of new entries and of decoy work; tests lower it. */
  readonly kdf?: IKdfParams;
  /** Runs after every sign-in: auto-lock, the menu. */
  readonly onSignIn: () => void;
}

/** Sign-in, recovery, password change and lock (MASTERPLAN 4.5). */
export interface IAuthService {
  /** `session:getState`. */
  state: () => SessionState;
  /** `auth:signIn`. */
  signIn: (input: z.output<typeof signInSchema>) => Promise<SessionUser>;
  /** `auth:recover`: resets an admin's password and signs them in. */
  recover: (input: z.output<typeof recoverSchema>) => Promise<SessionUser>;
  /** `auth:changePassword`: the signed-in account's own password. */
  changePassword: (
    input: z.output<typeof changePasswordSchema>
  ) => Promise<SessionUser>;
  /** `auth:lock`. */
  lock: () => void;
}

function invalidCredentials(): AppError {
  return new AppError("AUTH_INVALID_CREDENTIALS");
}

/** Creates the auth service. Electron-free, so it runs in plain Node. */
export function createAuthService(deps: IAuthServiceDeps): IAuthService {
  const kdf = deps.kdf ?? KDF_PARAMS;

  /**
   * Opens the database with an unwrapped key and starts the session for the
   * account `find` returns, if `allow` accepts it. `write` adds the caller's
   * changes to the sign-in transaction and returns what it changed in the
   * row. The key is wiped on any failure.
   */
  function startSession(
    dek: Buffer,
    find: (handle: IStoreHandle) => UserRow | undefined,
    allow: (row: UserRow) => AppError | undefined,
    write: (
      tx: StoreExecutor,
      row: UserRow,
      now: string
    ) => Partial<UserRow> = () => ({})
  ): SessionUser {
    let handle: IStoreHandle;
    try {
      handle = deps.openStore(dek);
    } catch (error) {
      wipe(dek);
      throw error;
    }
    let user: SessionUser;
    try {
      const row = find(handle);
      if (row === undefined) {
        throw invalidCredentials();
      }
      const refusal = allow(row);
      if (refusal !== undefined) {
        throw refusal;
      }
      user = handle.db.transaction((tx) => {
        const now = deps.clock.now().toISOString();
        const changed = write(tx, row, now);
        updateUser(tx, row.id, { lastLoginAt: now }, now);
        recordAudit(tx, {
          userId: row.id,
          action: "LOGIN",
          entity: AUDIT_ENTITIES.user,
          entityId: row.id,
          at: now,
        });
        return toSessionUser({ ...row, ...changed });
      });
    } catch (error) {
      handle.close();
      wipe(dek);
      throw error;
    }
    deps.session.begin(user, handle, dek);
    deps.onSignIn();
    return user;
  }

  return {
    state: () => {
      const user = deps.session.user();
      if (user !== undefined) {
        return { status: "unlocked", user };
      }
      return { status: readFolderState(deps.files) };
    },

    signIn: (input) =>
      deps.throttle.attempt(async () => {
        const keyring = requireKeyring(deps.files.keyringFile);
        const entry = findUserEntry(keyring, input.username);
        if (entry === undefined) {
          await spendDecoyWork(input.password, kdf);
          throw invalidCredentials();
        }
        const dek = await openEntry(
          entry,
          input.password,
          userAad(entry.userId)
        );
        if (dek === undefined) {
          throw invalidCredentials();
        }
        return startSession(
          dek,
          (handle) => findUserById(handle.db, entry.userId),
          (row) => (row.isActive ? undefined : invalidCredentials())
        );
      }),

    recover: (input) =>
      deps.throttle.attempt(async () => {
        const keyring = requireKeyring(deps.files.keyringFile);
        const dek = await openEntry(
          keyring.recovery,
          recoveryKeyBytes(input.recoveryKey),
          RECOVERY_AAD
        );
        if (dek === undefined) {
          throw new AppError("RECOVERY_KEY_INVALID");
        }
        let sealKey: ISealKey;
        try {
          sealKey = await deriveSealKey(input.newPassword, kdf);
        } catch (error) {
          wipe(dek);
          throw error;
        }
        try {
          return startSession(
            dek,
            (handle) => findUserByUsername(handle.db, input.username),
            // The recovery key resets an active admin only (MASTERPLAN 4.5).
            (row) =>
              row.isActive && row.role === "ADMIN"
                ? undefined
                : new AppError("FORBIDDEN"),
            (tx, row, now) => {
              updateUser(tx, row.id, { mustChangePassword: false }, now);
              recordAudit(tx, {
                userId: row.id,
                action: "UPDATE",
                entity: AUDIT_ENTITIES.userPassword,
                entityId: row.id,
                at: now,
              });
              const wrapped = sealWith(sealKey, dek, userAad(row.id));
              changeKeyring(deps.files.keyringFile, (current) =>
                withUserEntry(current, {
                  userId: row.id,
                  username: row.username,
                  ...wrapped,
                })
              );
              return { mustChangePassword: false };
            }
          );
        } finally {
          wipe(sealKey.kek);
        }
      }),

    changePassword: async (input) => {
      const user = deps.session.user();
      if (user === undefined) {
        throw new AppError("SESSION_LOCKED");
      }
      if (passwordMatchesUsername(input.newPassword, user.username)) {
        throw new AppError("VALIDATION_FAILED", {
          issues: [{ path: ["newPassword"], code: "custom" }],
        });
      }
      return deps.throttle.attempt(async () => {
        const entry = requireKeyring(deps.files.keyringFile).users.find(
          (candidate) => candidate.userId === user.id
        );
        const check =
          entry === undefined
            ? undefined
            : await openEntry(entry, input.currentPassword, userAad(user.id));
        if (check === undefined) {
          throw invalidCredentials();
        }
        wipe(check);
        const sealKey = await deriveSealKey(input.newPassword, kdf);
        try {
          // Read the session again: it may have locked during Argon2id.
          const db = deps.session.db();
          const wrapped = sealWith(
            sealKey,
            deps.session.dataKey(),
            userAad(user.id)
          );
          db.transaction((tx) => {
            const now = deps.clock.now().toISOString();
            updateUser(tx, user.id, { mustChangePassword: false }, now);
            recordAudit(tx, {
              userId: user.id,
              action: "UPDATE",
              entity: AUDIT_ENTITIES.userPassword,
              entityId: user.id,
              at: now,
            });
            changeKeyring(deps.files.keyringFile, (current) =>
              withUserEntry(current, {
                userId: user.id,
                username: user.username,
                ...wrapped,
              })
            );
          });
        } finally {
          wipe(sealKey.kek);
        }
        deps.session.update({ mustChangePassword: false });
        return { ...user, mustChangePassword: false };
      });
    },

    lock: () => {
      deps.session.lock("manual");
    },
  };
}
