// Must be the first import: it turns on Zod's jitless mode before any schema
// is built, because the CSP forbids eval (MASTERPLAN 4.1).
import "../../shared/zod.ts";
import "./styles/globals.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";

import { DEFAULT_LANGUAGE } from "../../shared/i18n/config.ts";
import { AppProviders } from "./app/providers.tsx";
import { createAppRouter } from "./app/router.tsx";
import { APP_INFO_QUERY_KEY } from "./app/use-app-info.ts";
import { createRendererI18n } from "./i18n/index.ts";
import { createQueryClient } from "./lib/query-client.ts";

import type { SpendfoldApi } from "../../shared/ipc/api.ts";
import type { Root } from "react-dom/client";

/**
 * Mounts the app into `container`. The language comes from main first, so
 * the first frame is already translated; if main cannot answer, English is
 * used and the app info is fetched again by the first screen that needs it.
 */
export async function mountApp(
  container: HTMLElement,
  api: SpendfoldApi = window.spendfold
): Promise<Root> {
  const queryClient = createQueryClient();
  const info = await api.app.getInfo();
  if (info.ok) {
    queryClient.setQueryData(APP_INFO_QUERY_KEY, info.data);
  }
  const language = info.ok ? info.data.language : DEFAULT_LANGUAGE;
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
void mountApp(container);
