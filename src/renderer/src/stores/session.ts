import { create } from "zustand";

import type { LockReason } from "@shared/schemas/auth.ts";

/**
 * UI-only state around the session (MASTERPLAN 5: Zustand under stores/).
 * Kept in memory only: nothing here is written to disk.
 */
export interface ISessionUiState {
  /** Why the session last locked, shown on the lock screen once. */
  readonly lockReason: LockReason | undefined;
  /** The last signed-in username, to fill the lock screen. */
  readonly lastUsername: string;
  readonly setLocked: (reason: LockReason) => void;
  readonly setSignedIn: (username: string) => void;
}

/** The session's UI state. */
export const useSessionUiStore = create<ISessionUiState>()((set) => ({
  lockReason: undefined,
  lastUsername: "",
  setLocked: (reason) => {
    set({ lockReason: reason });
  },
  setSignedIn: (username) => {
    set({ lockReason: undefined, lastUsername: username });
  },
}));
