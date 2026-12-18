import { SearchIcon } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, Outlet } from "react-router";

import { Input } from "@/components/ui/input.tsx";
import { cn } from "@/lib/utils.ts";
import { resolveLanguage } from "@shared/i18n/config.ts";
import { SHORTCUTS } from "@shared/shortcuts.ts";

import { HELP_ARTICLES } from "./articles.ts";
import { groupedErrorCodes } from "./error-groups.ts";
import { markdownToText, searchHelp } from "./search.ts";
import {
  errorHelpPath,
  helpPath,
  isArticleTopic,
  topicsFor,
  useHelpBase,
} from "./topics.ts";

import type { IHelpDocument } from "./search.ts";
import type { HelpBase } from "./topics.ts";
import type { TFunction } from "i18next";

/** Longest search the help accepts; longer input is ignored. */
const SEARCH_MAX_LENGTH = 200;

/** Every page and error entry the search can find, in the help's order. */
export function helpDocuments(
  base: HelpBase,
  t: TFunction,
  language: string
): readonly IHelpDocument[] {
  const articles = HELP_ARTICLES[resolveLanguage([language])];
  const pages = topicsFor(base).map((topic) => {
    let body = "";
    if (isArticleTopic(topic)) {
      body = markdownToText(articles[topic]);
    } else if (topic === "keyboard-shortcuts") {
      body = SHORTCUTS.map((item) => t(item.label)).join(" ");
    }
    return {
      path: helpPath(base, topic),
      title: t(`help:topics.${topic}.title`),
      summary: t(`help:topics.${topic}.summary`),
      body,
    };
  });
  const errors = groupedErrorCodes().flatMap(({ codes }) =>
    codes.map((code) => ({
      path: errorHelpPath(base, code),
      title: code,
      summary: t(`errors:${code}`),
      body: `${t(`help:errors.${code}.cause`)} ${t(`help:errors.${code}.action`)}`,
    }))
  );
  return [...pages, ...errors];
}

const ITEM_CLASS =
  "block rounded-md px-2 py-1.5 text-sm outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * The help center's frame (owner decision, Phase 10): the topic list with
 * a search field on the left and the page on the right. While a search is
 * typed, the list shows the pages and error entries that match.
 */
export function HelpLayout(): React.JSX.Element {
  const { t, i18n } = useTranslation();
  const base = useHelpBase();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const documents = useMemo(
    () => helpDocuments(base, t, i18n.language),
    [base, t, i18n.language]
  );
  const searching = query.trim() !== "";
  const results = searching ? searchHelp(documents, query, i18n.language) : [];
  const searchStatus = (): string => {
    if (!searching) {
      return "";
    }
    return results.length === 0
      ? t("help:search.none", { query: query.trim() })
      : t("help:search.results", { count: results.length });
  };

  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-start">
      <nav
        aria-label={t("help:topicsLabel")}
        className="flex w-full shrink-0 flex-col gap-3 md:sticky md:top-4 md:w-60"
      >
        <div className="relative">
          <label
            htmlFor={searchId}
            className="sr-only"
          >
            {t("help:search.label")}
          </label>
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={searchId}
            type="search"
            value={query}
            maxLength={SEARCH_MAX_LENGTH}
            autoComplete="off"
            placeholder={t("help:search.placeholder")}
            className="pl-8"
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </div>
        <p
          role="status"
          className={cn(
            "text-xs text-muted-foreground",
            !searching && "sr-only"
          )}
        >
          {searchStatus()}
        </p>
        <ul className="flex flex-col gap-0.5">
          {(searching
            ? results
            : documents.slice(0, topicsFor(base).length)
          ).map((document) => (
            <li key={document.path}>
              <NavLink
                to={document.path}
                end
                className={({ isActive }) =>
                  cn(ITEM_CLASS, isActive && "bg-accent font-medium")
                }
              >
                {document.title}
                {searching ? (
                  <span className="block truncate text-xs text-muted-foreground">
                    {document.summary}
                  </span>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
