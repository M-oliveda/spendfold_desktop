import type { Role } from "../../shared/roles.ts";

/** The signed-in account, as the IPC router sees it. */
export interface ISession {
  readonly userId: number;
  readonly role: Role;
  /**
   * The account signed in with a temporary password: until it is changed,
   * the router answers `PASSWORD_CHANGE_REQUIRED` on every channel that is
   * not marked `allowWhilePasswordChange` (MASTERPLAN 4.5).
   */
  readonly mustChangePassword: boolean;
}

/**
 * Reads the current session. Roles always come from here, never from the
 * renderer (MASTERPLAN 4.2). `null` means locked.
 */
export interface ISessionReader {
  current: () => ISession | null;
}
