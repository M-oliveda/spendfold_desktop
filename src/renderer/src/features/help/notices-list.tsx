import { useTranslation } from "react-i18next";

import { THIRD_PARTY_NOTICES } from "./third-party-notices.ts";

/**
 * The third-party notices (MASTERPLAN 11): each package the app ships and
 * its license text, generated at build time. Its own chunk, loaded only
 * when About opens, because the license texts are large.
 */
export function NoticesList(): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-1">
      {THIRD_PARTY_NOTICES.map((notice) => (
        <li key={`${notice.name}@${notice.version}`}>
          <details className="group rounded-md border px-3 py-2">
            <summary className="cursor-pointer text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <span className="font-medium">{notice.name}</span>
              <span className="ms-2 text-muted-foreground">
                {notice.version}
              </span>
              <span className="ms-2 text-muted-foreground">
                {t("help:about.notices.license", { license: notice.license })}
              </span>
            </summary>
            {notice.text === null ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {t("help:about.notices.none")}
              </p>
            ) : (
              <pre className="mt-2 font-mono text-xs break-words whitespace-pre-wrap">
                {notice.text}
              </pre>
            )}
          </details>
        </li>
      ))}
    </ul>
  );
}
