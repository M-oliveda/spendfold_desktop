import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { showToast } from "@/components/ui/toast.tsx";
import { errorToastLink } from "@/features/help/error-help.ts";
import { helpBaseFor } from "@/features/help/topics.ts";
import { IpcError, unwrap } from "@/lib/ipc.ts";

import { SESSION_QUERY_KEY } from "./session-key.ts";
import { APP_INFO_QUERY_KEY } from "./use-app-info.ts";

import type { AppInfo } from "@shared/schemas/app.ts";
import type { SessionState } from "@shared/schemas/auth.ts";
import type {
  PreferencesUpdate,
  UiPreferences,
} from "@shared/schemas/preferences.ts";
import type {
  QueryClient,
  UseMutationResult,
  UseQueryResult,
} from "@tanstack/react-query";
import type { i18n } from "i18next";

/** The query key of `preferences:get`. */
export const PREFERENCES_QUERY_KEY = ["preferences"] as const;

/** Fetches the app-wide preferences from main. */
export function fetchPreferences(): Promise<UiPreferences> {
  return unwrap(window.spendfold.preferences.get());
}

/**
 * The app-wide theme, language and sidebar state. Main tells the page about
 * every change (`preferences:changed`), so the query is never stale.
 */
export function usePreferences(): UseQueryResult<UiPreferences> {
  return useQuery({
    queryKey: PREFERENCES_QUERY_KEY,
    queryFn: fetchPreferences,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/**
 * Applies new preferences to the page: the query cache, the language of
 * i18next and `<html lang>`. The theme follows the cache
 * (src/renderer/src/app/theme.ts).
 */
export function applyPreferences(
  queryClient: QueryClient,
  i18n: i18n,
  next: UiPreferences
): void {
  queryClient.setQueryData(PREFERENCES_QUERY_KEY, next);
  queryClient.setQueryData<AppInfo>(APP_INFO_QUERY_KEY, (info) =>
    info === undefined ? info : { ...info, language: next.language }
  );
  document.documentElement.lang = next.language;
  if (i18n.language !== next.language) {
    void i18n.changeLanguage(next.language);
  }
}

/** Saves a preference; a failure shows a translated error toast. */
export function useUpdatePreferences(): UseMutationResult<
  UiPreferences,
  Error,
  PreferencesUpdate
> {
  const queryClient = useQueryClient();
  const { t, i18n } = useTranslation();
  return useMutation({
    mutationFn: (patch: PreferencesUpdate) =>
      unwrap(window.spendfold.preferences.update(patch)),
    onSuccess: (next) => {
      applyPreferences(queryClient, i18n, next);
    },
    onError: (error) => {
      const code = error instanceof IpcError ? error.code : "SPF-9001";
      showToast({
        type: "error",
        title: t("app:shell.preferenceNotSaved"),
        description: t(`errors:${code}`),
        link: errorToastLink(
          code,
          t,
          helpBaseFor(queryClient.getQueryData<SessionState>(SESSION_QUERY_KEY))
        ),
      });
    },
  });
}

/**
 * Follows changes made outside the page, such as the native menu's Theme
 * and Language items (`preferences:changed`).
 */
export function usePreferencesSync(): void {
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();
  useEffect(
    () =>
      window.spendfold.on.preferencesChanged((next) => {
        applyPreferences(queryClient, i18n, next);
      }),
    [queryClient, i18n]
  );
}
