import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/lib/ipc.ts";

import type {
  RegenerateRecoveryKeyInput,
  UserCreateInput,
  UserResetPasswordInput,
  UserRow,
  UserSetActiveInput,
  UserUpdateInput,
} from "@shared/schemas/users.ts";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

/** The query key of `users:list`. */
export const USERS_QUERY_KEY = ["users"] as const;

/** Every account (`users:list`, admin only). */
export function useUsers(): UseQueryResult<UserRow[]> {
  return useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: () => unwrap(window.spendfold.users.list()),
  });
}

/** A user mutation that refreshes the list when it succeeds. */
function useUserMutation<TInput>(
  call: (input: TInput) => Promise<UserRow>
): UseMutationResult<UserRow, Error, TInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
  });
}

/** `users:create`. */
export function useCreateUser(): UseMutationResult<
  UserRow,
  Error,
  UserCreateInput
> {
  return useUserMutation((input: UserCreateInput) =>
    unwrap(window.spendfold.users.create(input))
  );
}

/** `users:update`. */
export function useUpdateUser(): UseMutationResult<
  UserRow,
  Error,
  UserUpdateInput
> {
  return useUserMutation((input: UserUpdateInput) =>
    unwrap(window.spendfold.users.update(input))
  );
}

/** `users:setActive`. */
export function useSetUserActive(): UseMutationResult<
  UserRow,
  Error,
  UserSetActiveInput
> {
  return useUserMutation((input: UserSetActiveInput) =>
    unwrap(window.spendfold.users.setActive(input))
  );
}

/** `users:resetPassword`. */
export function useResetPassword(): UseMutationResult<
  UserRow,
  Error,
  UserResetPasswordInput
> {
  return useUserMutation((input: UserResetPasswordInput) =>
    unwrap(window.spendfold.users.resetPassword(input))
  );
}

/** `users:regenerateRecoveryKey`; the key is shown once, never cached. */
export function useRegenerateRecoveryKey(): UseMutationResult<
  { recoveryKey: string },
  Error,
  RegenerateRecoveryKeyInput
> {
  return useMutation({
    mutationFn: (input: RegenerateRecoveryKeyInput) =>
      unwrap(window.spendfold.users.regenerateRecoveryKey(input)),
  });
}
