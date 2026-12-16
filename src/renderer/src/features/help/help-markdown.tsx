import { ExternalLinkIcon } from "lucide-react";
import Markdown from "react-markdown";
import { Link } from "react-router";

import { REPOSITORY_URL } from "@shared/links.ts";

import { useHelpBase } from "./topics.ts";

import type { HelpBase } from "./topics.ts";
import type { Components } from "react-markdown";

/** A link between help pages, written `help:<topic>` in the Markdown. */
const HELP_SCHEME = "help:";

/**
 * Keeps only the links help may hold: `help:` pages and pages of the
 * project's repository, which the window hands to the system browser
 * (MASTERPLAN 4.1). Anything else becomes plain text.
 */
export function helpUrlTransform(url: string): string {
  if (url.startsWith(HELP_SCHEME)) {
    return url;
  }
  if (url === REPOSITORY_URL || url.startsWith(`${REPOSITORY_URL}/`)) {
    return url;
  }
  return "";
}

/** Where a `help:` link leads under `base`; other links are unchanged. */
export function resolveHelpHref(href: string, base: HelpBase): string {
  return href.startsWith(HELP_SCHEME)
    ? `${base}/${href.slice(HELP_SCHEME.length)}`
    : href;
}

const LINK_CLASS =
  "text-primary underline underline-offset-4 hover:no-underline";

function HelpAnchor({
  href,
  children,
}: {
  readonly href: string | undefined;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const base = useHelpBase();
  if (href === undefined || href === "") {
    return <>{children}</>;
  }
  if (href.startsWith(HELP_SCHEME)) {
    return (
      <Link
        to={resolveHelpHref(href, base)}
        className={LINK_CLASS}
      >
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1 ${LINK_CLASS}`}
    >
      {children}
      <ExternalLinkIcon
        aria-hidden="true"
        className="size-3.5"
      />
    </a>
  );
}

// The article's title is the page's h1, so Markdown headings start at h2.
const COMPONENTS: Components = {
  h2: ({ children }) => (
    <h2 className="mt-8 font-heading text-lg font-medium tracking-tight first:mt-0">
      {children}
    </h2>
  ),
  p: ({ children }) => <p className="mt-3 leading-relaxed">{children}</p>,
  ul: ({ children }) => (
    <ul className="mt-3 flex list-disc flex-col gap-1.5 ps-6">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-3 flex list-decimal flex-col gap-1.5 ps-6">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  code: ({ children }) => (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
      {children}
    </code>
  ),
  a: ({ href, children }) => <HelpAnchor href={href}>{children}</HelpAnchor>,
};

/**
 * A help article's Markdown (MASTERPLAN 4.9). Raw HTML is dropped
 * (`skipHtml`) and images are not allowed (owner decision, Phase 10), so
 * the text can only produce the elements above; react-markdown builds
 * React elements, with no `eval` and no inline styles, as the CSP needs.
 */
export function HelpMarkdown({
  children,
}: {
  readonly children: string;
}): React.JSX.Element {
  return (
    <div className="text-sm">
      <Markdown
        skipHtml
        disallowedElements={["img"]}
        unwrapDisallowed
        urlTransform={helpUrlTransform}
        components={COMPONENTS}
      >
        {children}
      </Markdown>
    </div>
  );
}
