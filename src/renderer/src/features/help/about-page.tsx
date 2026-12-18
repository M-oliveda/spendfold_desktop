import { ExternalLinkIcon } from "lucide-react";
import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";

import { useAppInfo } from "@/app/use-app-info.ts";
import { Spinner } from "@/components/ui/spinner.tsx";
import { REPOSITORY_URL } from "@shared/links.ts";

// The license texts are large: their chunk loads only when About opens.
const NoticesList = lazy(async () => {
  const loaded = await import("./notices-list.tsx");
  return { default: loaded.NoticesList };
});

/**
 * About Spendfold (MASTERPLAN 4.9): version, author, license, the source
 * code and the third-party notices. The link opens in the system browser:
 * the window refuses popups and hands allow-listed `https://` links to the
 * OS (MASTERPLAN 4.1).
 */
export function AboutPage(): React.JSX.Element {
  const { t } = useTranslation();
  const { data: info } = useAppInfo();
  return (
    <section
      aria-labelledby="about-title"
      className="flex max-w-prose flex-col gap-4"
    >
      <h1
        id="about-title"
        className="font-heading text-2xl font-medium tracking-tight"
      >
        {t("common:appName")}
      </h1>
      {info === undefined ? null : (
        <p className="text-sm text-muted-foreground">
          {t("app:about.version", { version: info.version })}
        </p>
      )}
      <p className="text-sm">{t("app:author")}</p>
      <p className="text-sm">{t("app:about.license")}</p>
      <p className="text-sm">
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-primary underline underline-offset-4 hover:no-underline"
        >
          {t("app:about.source")}
          <ExternalLinkIcon
            aria-hidden="true"
            className="size-3.5"
          />
        </a>
      </p>
      <section
        aria-labelledby="notices-title"
        className="mt-4 flex flex-col gap-3"
      >
        <h2
          id="notices-title"
          className="font-heading text-lg font-medium tracking-tight"
        >
          {t("help:about.notices.title")}
        </h2>
        <p className="text-sm">{t("help:about.notices.intro")}</p>
        <p className="text-sm text-muted-foreground">
          {t("help:about.notices.electron")}
        </p>
        <Suspense fallback={<Spinner />}>
          <NoticesList />
        </Suspense>
      </section>
    </section>
  );
}
