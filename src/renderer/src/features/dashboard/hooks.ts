import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { EXPENSES_QUERY_KEY } from "@/features/families/hooks.ts";
import { unwrap } from "@/lib/ipc.ts";

import type { Dashboard } from "@shared/schemas/dashboard.ts";
import type { UseQueryResult } from "@tanstack/react-query";

/**
 * The dashboard seen from `today` (`dashboard:get`). Its key sits under the
 * expenses key, so any change to expenses, classes or families refreshes it.
 */
export function useDashboard(today: string): UseQueryResult<Dashboard> {
  return useQuery({
    queryKey: [...EXPENSES_QUERY_KEY, "dashboard", today],
    queryFn: () => unwrap(window.spendfold.dashboard.get({ today })),
    placeholderData: keepPreviousData,
  });
}
