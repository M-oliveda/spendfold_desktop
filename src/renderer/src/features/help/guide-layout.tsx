import { ArrowLeftIcon, WalletIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { buttonVariants } from "@/lib/button-variants.ts";

import { HelpLayout } from "./help-layout.tsx";
import { HELP_BASE_CONTEXT, HELP_BASES } from "./topics.ts";

/**
 * Help before signing in (owner decision, Phase 10): the lock, recovery,
 * setup and password screens link here, under `/guide`. It shows the same
 * help as the shell without the account's screens, and reads nothing from
 * the data, so it needs no session. "Back" returns to whichever of those
 * screens the session needs (the gate decides).
 */
export function GuideLayout(): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <HELP_BASE_CONTEXT value={HELP_BASES.guide}>
      <div className="flex min-h-svh flex-col gap-6 bg-muted/30 p-6">
        <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-heading text-lg font-semibold">
            <WalletIcon
              aria-hidden="true"
              className="size-5 text-primary"
            />
            {t("help:guide.title")}
          </p>
          <Link
            to="/"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeftIcon aria-hidden="true" />
            {t("help:guide.back")}
          </Link>
        </header>
        <main className="mx-auto w-full max-w-5xl rounded-lg border bg-background p-6">
          <HelpLayout />
        </main>
      </div>
    </HELP_BASE_CONTEXT>
  );
}
