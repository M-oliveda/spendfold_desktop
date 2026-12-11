import { QueryClient } from "@tanstack/react-query";

/**
 * Creates the app's query client (D19, TanStack Query over IPC). Calls go to
 * the local main process, so a failure is a real answer (a validation error,
 * a locked session), not a flaky network: queries are not retried, and
 * window focus does not refetch.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
}
