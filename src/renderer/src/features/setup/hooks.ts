import { useMutation } from "@tanstack/react-query";

import { unwrap } from "@/lib/ipc.ts";

import type { SessionUser } from "@shared/schemas/auth.ts";
import type {
  SetupCompleteInput,
  SetupPrepare,
} from "@shared/schemas/setup.ts";
import type { UseMutationResult } from "@tanstack/react-query";

/**
 * `setup:prepare`: a mutation, not a query, because every call makes a new
 * recovery key, which must never sit in a cache.
 */
export function useSetupPrepare(): UseMutationResult<
  SetupPrepare,
  Error,
  void
> {
  return useMutation({
    mutationFn: () => unwrap(window.spendfold.setup.prepare()),
  });
}

/** `setup:complete`. */
export function useSetupComplete(): UseMutationResult<
  SessionUser,
  Error,
  SetupCompleteInput
> {
  return useMutation({
    mutationFn: (input: SetupCompleteInput) =>
      unwrap(window.spendfold.setup.complete(input)),
  });
}
