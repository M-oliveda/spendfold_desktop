import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";

import { groupedErrorCodes } from "./error-groups.ts";
import { HelpPage } from "./help-pages.tsx";

/**
 * `/help/error-codes` (MASTERPLAN 4.9): every `SPF-` code with its
 * message, why it happens and what to do, grouped by range. The list is
 * built from `src/shared/errors.ts`, so a new code cannot be left out, and
 * `/help/error-codes/<code>` moves focus to that code's entry.
 */
export function ErrorCodesPage(): React.JSX.Element {
  const { t } = useTranslation();
  const { code } = useParams();

  useEffect(() => {
    if (code !== undefined) {
      // Focusing also scrolls the entry into view.
      document.getElementById(code)?.focus();
    }
  }, [code]);

  return (
    <HelpPage title={t("help:topics.error-codes.title")}>
      <p className="text-sm">{t("help:errors.intro")}</p>
      {groupedErrorCodes().map(({ group, codes }) => (
        <section
          key={group}
          aria-labelledby={`errors-${group}`}
          className="flex flex-col gap-3"
        >
          <h2
            id={`errors-${group}`}
            className="mt-4 font-heading text-lg font-medium tracking-tight"
          >
            {t(`help:errors.groups.${group}`)}
          </h2>
          {codes.map((entry) => (
            <section
              key={entry}
              id={entry}
              tabIndex={-1}
              aria-labelledby={`${entry}-title`}
              className="flex scroll-mt-4 flex-col gap-2 rounded-lg border bg-card p-4 text-sm text-card-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <h3
                id={`${entry}-title`}
                className="font-mono text-sm font-semibold"
              >
                {entry}
              </h3>
              <p className="font-medium">{t(`errors:${entry}`)}</p>
              <dl className="flex flex-col gap-1">
                <dt className="text-muted-foreground">
                  {t("help:errors.cause")}
                </dt>
                <dd>{t(`help:errors.${entry}.cause`)}</dd>
                <dt className="mt-1 text-muted-foreground">
                  {t("help:errors.action")}
                </dt>
                <dd>{t(`help:errors.${entry}.action`)}</dd>
              </dl>
            </section>
          ))}
        </section>
      ))}
    </HelpPage>
  );
}
