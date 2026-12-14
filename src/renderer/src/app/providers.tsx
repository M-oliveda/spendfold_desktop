import { CSPProvider } from "@base-ui/react/csp-provider";
import { QueryClientProvider } from "@tanstack/react-query";
import { I18nextProvider, useTranslation } from "react-i18next";

import { ToastProvider } from "@/components/ui/toast.tsx";
import { TooltipProvider } from "@/components/ui/tooltip.tsx";

import { usePreferencesSync } from "./preferences.ts";

import type { QueryClient } from "@tanstack/react-query";
import type { i18n } from "i18next";
import type { ReactNode } from "react";

/** Props of {@link AppProviders}. */
export interface IAppProvidersProps {
  readonly queryClient: QueryClient;
  readonly i18n: i18n;
  readonly children: ReactNode;
}

function ShellProviders({
  children,
}: {
  readonly children: ReactNode;
}): React.JSX.Element {
  const { t } = useTranslation();
  usePreferencesSync();
  return (
    <TooltipProvider>
      <ToastProvider
        closeLabel={t("app:shell.dismiss")}
        regionLabel={t("app:shell.notifications")}
      >
        {children}
      </ToastProvider>
    </TooltipProvider>
  );
}

/**
 * The app-wide providers: data (TanStack Query), translations, tooltips,
 * toasts and the preference sync. `CSPProvider disableStyleElements` stops
 * Base UI from rendering `<style>` elements, which the CSP blocks; their CSS
 * is in globals.css (ADR 0005).
 */
export function AppProviders({
  queryClient,
  i18n,
  children,
}: IAppProvidersProps): React.JSX.Element {
  return (
    <CSPProvider disableStyleElements>
      <QueryClientProvider client={queryClient}>
        <I18nextProvider i18n={i18n}>
          <ShellProviders>{children}</ShellProviders>
        </I18nextProvider>
      </QueryClientProvider>
    </CSPProvider>
  );
}
