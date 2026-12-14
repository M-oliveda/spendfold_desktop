import { WalletIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils.ts";

import type { ReactNode } from "react";

/** Props of {@link AuthLayout}. */
export interface IAuthLayoutProps {
  readonly children: ReactNode;
  /** Wider for the setup wizard. */
  readonly wide?: boolean;
}

/**
 * The page around the screens shown before the shell (owner decision,
 * Phase 5): the app name above one centered card, at any window size.
 */
export function AuthLayout({
  children,
  wide = false,
}: IAuthLayoutProps): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/30 p-6">
      <p className="flex items-center gap-2 font-heading text-lg font-semibold">
        <WalletIcon
          aria-hidden="true"
          className="size-5 text-primary"
        />
        {t("common:appName")}
      </p>
      <div className={cn("w-full", wide ? "max-w-xl" : "max-w-sm")}>
        {children}
      </div>
    </main>
  );
}
