import { errorHelpPath, HELP_BASES } from "./topics.ts";

import type { HelpBase } from "./topics.ts";
import type { IToastLink } from "@/components/ui/toast.tsx";
import type { TFunction } from "i18next";

// Links from an error to its help entry (owner decision, Phase 10). No
// hooks here, so app-wide code (preferences) can use them without
// importing the auth feature.

/**
 * The hash link to an error code's help entry, in the shell's help or in
 * the help without an account. A plain hash link works outside the router
 * too (toasts).
 */
export function errorHelpHref(
  code: string,
  base: HelpBase = HELP_BASES.shell
): string {
  return `#${errorHelpPath(base, code)}`;
}

/** The link's text: the code, then "What does this mean?". */
export function errorHelpLabel(code: string, t: TFunction): string {
  return `${code} · ${t("help:errors.link")}`;
}

/** A toast link to an error code's help entry. */
export function errorToastLink(
  code: string,
  t: TFunction,
  base: HelpBase = HELP_BASES.shell
): IToastLink {
  return { href: errorHelpHref(code, base), label: errorHelpLabel(code, t) };
}
