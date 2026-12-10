import { useQuery } from "@tanstack/react-query";

import { unwrap } from "../lib/ipc.ts";

import type { AppInfo } from "../../../shared/schemas/app.ts";
import type { UseQueryResult } from "@tanstack/react-query";

/** The query key of `app:getInfo`. */
export const APP_INFO_QUERY_KEY = ["app", "info"] as const;

/** Fetches the app info from main. */
export function fetchAppInfo(): Promise<AppInfo> {
  return unwrap(window.spendfold.app.getInfo());
}

/**
 * The running app's version, environment, platform, language and regional
 * locale. It does not change while the app runs, so it is never stale.
 */
export function useAppInfo(): UseQueryResult<AppInfo> {
  return useQuery({
    queryKey: APP_INFO_QUERY_KEY,
    queryFn: fetchAppInfo,
    staleTime: Number.POSITIVE_INFINITY,
  });
}
