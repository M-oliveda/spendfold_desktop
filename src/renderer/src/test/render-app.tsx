import { render } from "@testing-library/react";
import { RouterProvider } from "react-router/dom";
import { vi } from "vitest";

import { PREFERENCES_QUERY_KEY } from "@/app/preferences.ts";
import { AppProviders } from "@/app/providers.tsx";
import { createAppRouter } from "@/app/router.tsx";
import { APP_INFO_QUERY_KEY } from "@/app/use-app-info.ts";
import { SESSION_QUERY_KEY } from "@/features/auth/hooks.ts";
import { createRendererI18n } from "@/i18n/index.ts";
import { createQueryClient } from "@/lib/query-client.ts";

import { stubSpendfold } from "./fake-api.ts";

import type { IFakeApi } from "./fake-api.ts";
import type { QueryClient } from "@tanstack/react-query";
import type { RenderResult } from "@testing-library/react";
import type { i18n } from "i18next";
import type { ReactNode } from "react";

/** What {@link renderApp} returns. */
export interface IRenderedApp extends RenderResult {
  readonly fake: IFakeApi;
  readonly queryClient: QueryClient;
  readonly i18n: i18n;
}

/**
 * Renders `ui` inside the app's providers, with a fake `window.spendfold`
 * whose answers are already cached, as `mountApp` does.
 */
export function renderWithProviders(
  ui: ReactNode,
  fake: IFakeApi = stubSpendfold(),
  options: {
    readonly cacheAppInfo?: boolean;
    /** `false`: the gate asks main for the session itself. */
    readonly cacheSession?: boolean;
  } = {}
): IRenderedApp {
  const queryClient = createQueryClient();
  const preferences = fake.preferences();
  queryClient.setQueryData(PREFERENCES_QUERY_KEY, preferences);
  if (options.cacheSession !== false) {
    queryClient.setQueryData(SESSION_QUERY_KEY, fake.session);
  }
  if (options.cacheAppInfo === false) {
    // Main has not answered yet: the query waits forever.
    vi.mocked(fake.api.app.getInfo).mockReturnValue(
      new Promise(() => undefined)
    );
  } else {
    queryClient.setQueryData(APP_INFO_QUERY_KEY, {
      version: "0.1.0",
      env: "local",
      platform: "linux",
      language: preferences.language,
      regionalLocale: "en-US",
    });
  }
  const i18n = createRendererI18n(preferences.language);
  const result = render(
    <AppProviders
      queryClient={queryClient}
      i18n={i18n}
    >
      {ui}
    </AppProviders>
  );
  return { ...result, fake, queryClient, i18n };
}

/** Renders the whole app (shell and router) at `path`. */
export function renderApp(
  path = "/",
  fake: IFakeApi = stubSpendfold(),
  options: Parameters<typeof renderWithProviders>[2] = {}
): IRenderedApp {
  window.location.hash = `#${path}`;
  return renderWithProviders(
    <RouterProvider router={createAppRouter()} />,
    fake,
    options
  );
}
