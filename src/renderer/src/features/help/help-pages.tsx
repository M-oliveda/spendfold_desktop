import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";

import { resolveLanguage } from "@shared/i18n/config.ts";

import { HELP_ARTICLES } from "./articles.ts";
import { HelpMarkdown } from "./help-markdown.tsx";
import { helpPath, isArticleTopic, topicsFor, useHelpBase } from "./topics.ts";

import type { ReactNode } from "react";

const TITLE_CLASS = "font-heading text-2xl font-medium tracking-tight";

/** A help page: its title as the page's heading, then its content. */
export function HelpPage({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}): React.JSX.Element {
  return (
    <article
      aria-labelledby="help-title"
      className="flex max-w-prose flex-col gap-4"
    >
      <h1
        id="help-title"
        className={TITLE_CLASS}
      >
        {title}
      </h1>
      {children}
    </article>
  );
}

/** `/help`: the topics, each with what it covers. */
export function HelpIndexPage(): React.JSX.Element {
  const { t } = useTranslation();
  const base = useHelpBase();
  return (
    <HelpPage title={t("help:title")}>
      <p className="text-sm text-muted-foreground">{t("help:intro")}</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {topicsFor(base).map((topic) => (
          <li key={topic}>
            <Link
              to={helpPath(base, topic)}
              className="flex h-full flex-col gap-1 rounded-lg border bg-card p-4 text-card-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="font-medium">
                {t(`help:topics.${topic}.title`)}
              </span>
              <span className="text-sm text-muted-foreground">
                {t(`help:topics.${topic}.summary`)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </HelpPage>
  );
}

/** `/help/:topic`: a Markdown article in the UI language. */
export function HelpArticlePage(): React.JSX.Element {
  const { t, i18n } = useTranslation();
  const { topic = "" } = useParams();
  if (!isArticleTopic(topic)) {
    return (
      <HelpPage title={t("help:title")}>
        <p className="text-sm">{t("help:article.notFound")}</p>
      </HelpPage>
    );
  }
  const markdown = HELP_ARTICLES[resolveLanguage([i18n.language])][topic];
  return (
    <HelpPage title={t(`help:topics.${topic}.title`)}>
      <HelpMarkdown>{markdown}</HelpMarkdown>
    </HelpPage>
  );
}
