import { Navigate, Outlet, useLocation } from "react-router";

import {
  useActivityHeartbeat,
  useSessionEvents,
  useSessionState,
} from "@/features/auth/hooks.ts";
import { IncompletePage } from "@/features/auth/incomplete-page.tsx";

import type { SessionState } from "@shared/schemas/auth.ts";

/** Screens shown before the shell. */
export const SESSION_PATHS = {
  setup: "/setup",
  lock: "/lock",
  recover: "/lock/recover",
  changePassword: "/change-password",
} as const;

const BEFORE_SHELL: ReadonlySet<string> = new Set(Object.values(SESSION_PATHS));

/**
 * Where the app must go from `pathname` in `state`, or `undefined` to stay
 * (MASTERPLAN 4.5, 4.6): first run → `/setup`; locked → `/lock` (or the
 * recovery form); a temporary password → `/change-password`; signed in →
 * any shell screen, never back to the screens above.
 */
export function redirectFor(
  state: SessionState,
  pathname: string
): string | undefined {
  switch (state.status) {
    case "setup":
      return pathname === SESSION_PATHS.setup ? undefined : SESSION_PATHS.setup;
    case "locked":
      return pathname === SESSION_PATHS.lock ||
        pathname === SESSION_PATHS.recover
        ? undefined
        : SESSION_PATHS.lock;
    case "incomplete":
      return undefined;
    case "unlocked":
      if (state.user.mustChangePassword) {
        return pathname === SESSION_PATHS.changePassword
          ? undefined
          : SESSION_PATHS.changePassword;
      }
      return BEFORE_SHELL.has(pathname) ? "/" : undefined;
  }
}

/**
 * The root route: sends every screen through the session's state, follows
 * `session:locked`, and reports activity for auto-lock while signed in.
 * The state is fetched by `mountApp` before the first frame.
 */
export function SessionGate(): React.JSX.Element | null {
  const { data: state, error } = useSessionState();
  const { pathname } = useLocation();
  useSessionEvents();
  useActivityHeartbeat(state?.status === "unlocked");

  if (error !== null) {
    // The route's error screen logs it and offers a reload.
    throw error;
  }
  if (state === undefined) {
    return null;
  }
  const target = redirectFor(state, pathname);
  if (target !== undefined) {
    return (
      <Navigate
        to={target}
        replace
      />
    );
  }
  return state.status === "incomplete" ? <IncompletePage /> : <Outlet />;
}
