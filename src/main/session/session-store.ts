import { wipe } from "../crypto/data-key.ts";
import { AppError } from "../lib/app-error.ts";

import type { LockReason, SessionUser } from "../../shared/schemas/auth.ts";
import type { AppDatabase, DbExecutor } from "../db/client.ts";
import type { ISession, ISessionReader } from "./session-reader.ts";

/** An open database as the session holds it. */
export interface IStoreHandle {
  readonly db: AppDatabase;
  /** Closes the connection. Safe to call twice. */
  readonly close: () => void;
}

/**
 * What services hand to repositories: the session's database or a
 * transaction on it. Services name it through here, never through `db/`.
 */
export type StoreExecutor = DbExecutor;

/** Opens the data folder's database with an unwrapped data key. */
export type OpenStore = (key: Buffer) => IStoreHandle;

/** An unlocked session: who, the open database and the data key. */
interface IUnlocked {
  user: SessionUser;
  readonly handle: IStoreHandle;
  readonly dek: Buffer;
}

/**
 * The one session of the app (MASTERPLAN 4.5). The data key lives only here,
 * in main-process memory; it is never persisted, sent over IPC or logged.
 */
export interface ISessionStore extends ISessionReader {
  /** The signed-in account, or `undefined` while locked. */
  user: () => SessionUser | undefined;
  /**
   * Starts a session that owns `handle` and `dek`. A session already open is
   * ended first, without the `onLock` notice (the caller is signing in).
   */
  begin: (user: SessionUser, handle: IStoreHandle, dek: Buffer) => void;
  /** Changes the signed-in account's role, name or password flag. */
  update: (patch: Partial<Omit<SessionUser, "id" | "username">>) => void;
  /**
   * The open database.
   *
   * @throws AppError `SESSION_LOCKED` while locked.
   */
  db: () => AppDatabase;
  /**
   * The data key, for wrapping it for another account. Never copy it.
   *
   * @throws AppError `SESSION_LOCKED` while locked.
   */
  dataKey: () => Buffer;
  /**
   * Closes the database, overwrites the data key and tells `onLock`. Does
   * nothing while already locked.
   */
  lock: (reason: LockReason) => void;
  /**
   * Like {@link lock} but without `onLock`: for quitting, when the window
   * and the menu are already gone.
   */
  close: () => void;
}

/** What {@link createSessionStore} needs. */
export interface ISessionStoreDeps {
  /** Runs after every lock: the `session:locked` event, the menu, timers. */
  readonly onLock: (reason: LockReason) => void;
}

/** Creates the session store; it starts locked. */
export function createSessionStore(deps: ISessionStoreDeps): ISessionStore {
  let state: IUnlocked | undefined;

  function end(): boolean {
    if (state === undefined) {
      return false;
    }
    state.handle.close();
    wipe(state.dek);
    state = undefined;
    return true;
  }

  function unlocked(): IUnlocked {
    if (state === undefined) {
      throw new AppError("SESSION_LOCKED");
    }
    return state;
  }

  return {
    current: (): ISession | null =>
      state === undefined
        ? null
        : {
            userId: state.user.id,
            role: state.user.role,
            mustChangePassword: state.user.mustChangePassword,
          },
    user: () => state?.user,
    begin: (user, handle, dek) => {
      end();
      state = { user, handle, dek };
    },
    update: (patch) => {
      const current = unlocked();
      current.user = { ...current.user, ...patch };
    },
    db: () => unlocked().handle.db,
    dataKey: () => unlocked().dek,
    lock: (reason) => {
      if (end()) {
        deps.onLock(reason);
      }
    },
    close: () => {
      end();
    },
  };
}
