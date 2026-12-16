import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { PREFERENCES_QUERY_KEY } from "@/app/preferences.ts";
import { SESSION_QUERY_KEY } from "@/app/session-key.ts";
import { APP_INFO_QUERY_KEY } from "@/app/use-app-info.ts";
import { unwrap } from "@/lib/ipc.ts";
import { usePrintSelectionStore } from "@/stores/print-selection.ts";
import { useSessionUiStore } from "@/stores/session.ts";

import type {
  ChangePasswordInput,
  LockReason,
  RecoverInput,
  SessionState,
  SessionUser,
  SignInInput,
} from "@shared/schemas/auth.ts";
import type {
  QueryClient,
  UseMutationResult,
  UseQueryResult,
} from "@tanstack/react-query";

/** The query key of `session:getState`. */
export { SESSION_QUERY_KEY } from "@/app/session-key.ts";

/** Queries that are app-wide and survive a lock (theme, language, info). */
const KEPT_ON_LOCK: ReadonlySet<unknown> = new Set([
  SESSION_QUERY_KEY[0],
  PREFERENCES_QUERY_KEY[0],
  APP_INFO_QUERY_KEY[0],
]);

/** Fetches where the app stands. */
export function fetchSessionState(): Promise<SessionState> {
  return unwrap(window.spendfold.session.getState());
}

/**
 * Where the app stands: setup, locked, incomplete or signed in. Every
 * change goes through this cache (sign-in answers, `session:locked`).
 */
export function useSessionState(): UseQueryResult<SessionState> {
  return useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSessionState,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** The signed-in account, or `undefined`. */
export function useSessionUser(): SessionUser | undefined {
  const { data } = useSessionState();
  return data?.status === "unlocked" ? data.user : undefined;
}

/**
 * Forgets everything read while signed in (MASTERPLAN 4.5: lock clears the
 * TanStack Query cache) and shows the lock screen. App-wide queries stay.
 */
export function applyLocked(
  queryClient: QueryClient,
  reason: LockReason
): void {
  queryClient.removeQueries({
    predicate: (query) => !KEPT_ON_LOCK.has(query.queryKey[0]),
  });
  queryClient.setQueryData<SessionState>(SESSION_QUERY_KEY, {
    status: "locked",
  });
  useSessionUiStore.getState().setLocked(reason);
  // "Hide from print" is a per-session choice (owner decision, Phase 7).
  usePrintSelectionStore.getState().clear();
}

/** Marks the session as signed in. */
export function applySignedIn(
  queryClient: QueryClient,
  user: SessionUser
): void {
  queryClient.setQueryData<SessionState>(SESSION_QUERY_KEY, {
    status: "unlocked",
    user,
  });
  useSessionUiStore.getState().setSignedIn(user.username);
}

/** Follows `session:locked` from main (manual, idle or power lock). */
export function useSessionEvents(): void {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      window.spendfold.on.sessionLocked(({ reason }) => {
        applyLocked(queryClient, reason);
      }),
    [queryClient]
  );
}

/** How often activity is reported to main, at most (auto-lock). */
export const ACTIVITY_INTERVAL_MS = 30_000;

/**
 * Reports keyboard and pointer activity in the window to main, at most
 * every 30 seconds, so auto-lock counts inactivity in Spendfold only
 * (owner decision, Phase 5).
 */
export function useActivityHeartbeat(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let last = 0;
    const report = (): void => {
      const now = Date.now();
      if (now - last >= ACTIVITY_INTERVAL_MS) {
        last = now;
        void window.spendfold.session.touch();
      }
    };
    window.addEventListener("pointerdown", report, true);
    window.addEventListener("keydown", report, true);
    return () => {
      window.removeEventListener("pointerdown", report, true);
      window.removeEventListener("keydown", report, true);
    };
  }, [enabled]);
}

/** `auth:signIn`. */
export function useSignIn(): UseMutationResult<
  SessionUser,
  Error,
  SignInInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SignInInput) =>
      unwrap(window.spendfold.auth.signIn(input)),
    onSuccess: (user) => {
      applySignedIn(queryClient, user);
    },
  });
}

/** `auth:recover`. */
export function useRecover(): UseMutationResult<
  SessionUser,
  Error,
  RecoverInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RecoverInput) =>
      unwrap(window.spendfold.auth.recover(input)),
    onSuccess: (user) => {
      applySignedIn(queryClient, user);
    },
  });
}

/** `auth:changePassword`. */
export function useChangePassword(): UseMutationResult<
  SessionUser,
  Error,
  ChangePasswordInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      unwrap(window.spendfold.auth.changePassword(input)),
    onSuccess: (user) => {
      applySignedIn(queryClient, user);
    },
  });
}

/** `auth:lock`; main answers with `session:locked` as well. */
export function useLock(): UseMutationResult<null, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(window.spendfold.auth.lock()),
    onSuccess: () => {
      applyLocked(queryClient, "manual");
    },
  });
}

/** `clipboard:writeRecoveryKey`. */
export function useCopyRecoveryKey(): UseMutationResult<null, Error, string> {
  return useMutation({
    mutationFn: (key: string) =>
      unwrap(window.spendfold.clipboard.writeRecoveryKey(key)),
  });
}
