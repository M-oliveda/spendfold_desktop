import { createContext, useContext } from "react";

import type { SessionState } from "@shared/schemas/auth.ts";

/**
 * The help articles written in Markdown (MASTERPLAN 4.9), one file per
 * language in `locales/<lang>/help/<topic>.md`, in reading order.
 */
export const ARTICLE_TOPICS = [
  "getting-started",
  "families-and-classes",
  "expenses-and-attachments",
  "reports-and-printing",
  "users-and-roles",
  "security-and-recovery",
  "backup",
  "settings-and-data-folder",
] as const;

/** A Markdown help article. */
export type ArticleTopic = (typeof ARTICLE_TOPICS)[number];

/**
 * Every help page in the topic list (owner decision, Phase 10): the
 * articles, then the pages built from the app's own data, so they cannot go
 * stale (shortcuts, error codes, About and its notices).
 */
export const HELP_TOPICS = [
  ...ARTICLE_TOPICS,
  "keyboard-shortcuts",
  "error-codes",
  "about",
] as const;

/** A help page. */
export type HelpTopic = (typeof HELP_TOPICS)[number];

/** Whether `value` names a Markdown article. */
export function isArticleTopic(value: string): value is ArticleTopic {
  return (ARTICLE_TOPICS as readonly string[]).includes(value);
}

/**
 * Where help lives: `/help` in the shell, `/guide` before signing in (owner
 * decision, Phase 10: the lock and setup screens open help without an
 * account). The session gate maps one to the other.
 */
export const HELP_BASES = { shell: "/help", guide: "/guide" } as const;

/** The base path of the help being shown. */
export type HelpBase = (typeof HELP_BASES)[keyof typeof HELP_BASES];

/** The help base of the current tree; the shell's unless a guide says so. */
export const HELP_BASE_CONTEXT = createContext<HelpBase>(HELP_BASES.shell);

/** The help base of the current tree. */
export function useHelpBase(): HelpBase {
  return useContext(HELP_BASE_CONTEXT);
}

/** The topics a help base lists: About needs the shell, so the guide drops it. */
export function topicsFor(base: HelpBase): readonly HelpTopic[] {
  return base === HELP_BASES.guide
    ? HELP_TOPICS.filter((topic) => topic !== "about")
    : HELP_TOPICS;
}

/** The path of a help page, such as `/help/backup`. */
export function helpPath(base: HelpBase, topic: HelpTopic): string {
  return `${base}/${topic}`;
}

/** The path of an error code's help entry, such as `/help/error-codes/SPF-3004`. */
export function errorHelpPath(base: HelpBase, code: string): string {
  return `${helpPath(base, "error-codes")}/${code}`;
}

/** Whether a router path is inside the help that needs no account. */
export function isGuidePath(pathname: string): boolean {
  return (
    pathname === HELP_BASES.guide || pathname.startsWith(`${HELP_BASES.guide}/`)
  );
}

/**
 * Which help a session can open: the shell's once signed in with a usable
 * password, otherwise the guide (owner decision, Phase 10).
 */
export function helpBaseFor(state: SessionState | undefined): HelpBase {
  return state?.status === "unlocked" && !state.user.mustChangePassword
    ? HELP_BASES.shell
    : HELP_BASES.guide;
}

/** A guide path under the shell's help: `/guide/backup` → `/help/backup`. */
export function guideToShell(pathname: string): string {
  return `${HELP_BASES.shell}${pathname.slice(HELP_BASES.guide.length)}`;
}
