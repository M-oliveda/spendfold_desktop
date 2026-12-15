import { useQuery } from "@tanstack/react-query";

import { unwrap } from "@/lib/ipc.ts";

import type { SettingsView } from "@shared/schemas/settings.ts";
import type { UseQueryResult } from "@tanstack/react-query";

/** The query key of `settings:get`. */
export const SETTINGS_QUERY_KEY = ["settings"] as const;

/** The settings every role may read: the app-wide currency (D12). */
export function useSettings(): UseQueryResult<SettingsView> {
  return useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: () => unwrap(window.spendfold.settings.get()),
  });
}
