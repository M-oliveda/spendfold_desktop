import type { Role } from "../../shared/roles.ts";

/** The signed-in account, as the IPC router sees it. */
export interface ISession {
  readonly userId: number;
  readonly role: Role;
}

/**
 * Reads the current session. Roles always come from here, never from the
 * renderer (MASTERPLAN 4.2). `null` means locked.
 */
export interface ISessionReader {
  current: () => ISession | null;
}

/**
 * The session until accounts exist (Phase 5): always locked, so every
 * channel that needs a role answers `SESSION_LOCKED`.
 */
export const LOCKED_SESSION: ISessionReader = Object.freeze({
  current: (): ISession | null => null,
});
