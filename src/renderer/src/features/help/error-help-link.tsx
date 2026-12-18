import { useTranslation } from "react-i18next";

import { useSessionState } from "@/features/auth/hooks.ts";

import { errorHelpHref, errorHelpLabel } from "./error-help.ts";
import { helpBaseFor } from "./topics.ts";

import type { HelpBase } from "./topics.ts";

/** The help an error link opens for the current session. */
export function useSessionHelpBase(): HelpBase {
  return helpBaseFor(useSessionState().data);
}

/**
 * Under an error message (owner decision, Phase 10): the code, which says
 * what failed precisely, as a link to its help entry.
 */
export function ErrorHelpLink({
  code,
}: {
  readonly code: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const base = useSessionHelpBase();
  return (
    <a
      href={errorHelpHref(code, base)}
      className="text-sm text-foreground underline underline-offset-4 hover:no-underline"
    >
      {errorHelpLabel(code, t)}
    </a>
  );
}
