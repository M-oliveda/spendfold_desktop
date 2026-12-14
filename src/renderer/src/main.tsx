// Must be the first import: it turns on Zod's jitless mode before any schema
// is built, because the CSP forbids eval (MASTERPLAN 4.1).
import "@shared/zod.ts";
import "./styles/globals.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";

import { DEFAULT_LANGUAGE } from "@shared/i18n/config.ts";

import { PREFERENCES_QUERY_KEY } from "./app/preferences.ts";
import { AppProviders } from "./app/providers.tsx";
import { createAppRouter } from "./app/router.tsx";
import { syncThemeClass } from "./app/theme.ts";
import { APP_INFO_QUERY_KEY } from "./app/use-app-info.ts";
import { SESSION_QUERY_KEY } from "./features/auth/hooks.ts";
import { createRendererI18n } from "./i18n/index.ts";
import { createQueryClient } from "./lib/query-client.ts";

import type { SpendfoldApi } from "@shared/ipc/api.ts";
import type { Root } from "react-dom/client";

/**
 * Mounts the app into `container`. The app info, preferences and session
 * state come from main first, so the first frame is already translated,
 * themed and on the right screen; if main cannot answer, English is used
 * and each query runs again in the first screen that needs it.
 */
export async function mountApp(
  container: HTMLElement,
  api: SpendfoldApi = window.spendfold
): Promise<Root> {
  const queryClient = createQueryClient();
  const [info, preferences, session] = await Promise.all([
    api.app.getInfo(),
    api.preferences.get(),
    api.session.getState(),
  ]);
  if (info.ok) {
    queryClient.setQueryData(APP_INFO_QUERY_KEY, info.data);
  }
  if (preferences.ok) {
    queryClient.setQueryData(PREFERENCES_QUERY_KEY, preferences.data);
  }
  // The session gate needs it to pick the first screen (setup, lock, …).
  if (session.ok) {
    queryClient.setQueryData(SESSION_QUERY_KEY, session.data);
  }
  syncThemeClass(queryClient);
  const language = preferences.ok
    ? preferences.data.language
    : DEFAULT_LANGUAGE;
  document.documentElement.lang = language;

  const root = createRoot(container);
  root.render(
    <StrictMode>
      <AppProviders
        queryClient={queryClient}
        i18n={createRendererI18n(language)}
      >
        <RouterProvider router={createAppRouter()} />
      </AppProviders>
    </StrictMode>
  );
  return root;
}

const container = document.getElementById("root");
if (container === null) {
  throw new Error("The #root element is missing from index.html.");
}
/** The app's root, once mounted (tests unmount it). */
export const MOUNTED: Promise<Root> = mountApp(container);
