import { QueryClientProvider } from "@tanstack/react-query";
import { I18nextProvider } from "react-i18next";

import type { QueryClient } from "@tanstack/react-query";
import type { i18n } from "i18next";
import type { ReactNode } from "react";

/** Props of {@link AppProviders}. */
export interface IAppProvidersProps {
  readonly queryClient: QueryClient;
  readonly i18n: i18n;
  readonly children: ReactNode;
}

/** The app-wide providers: data (TanStack Query) and translations. */
export function AppProviders({
  queryClient,
  i18n,
  children,
}: IAppProvidersProps): React.JSX.Element {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </QueryClientProvider>
  );
}
