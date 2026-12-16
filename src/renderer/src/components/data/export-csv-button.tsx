import { DownloadIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { errorToastLink } from "@/features/help/error-help.ts";
import { errorCodeOf } from "@/lib/errors.ts";

import type { ExportResult } from "@shared/schemas/paging.ts";
import type { UseMutationResult } from "@tanstack/react-query";

/** Props of {@link ExportCsvButton}. */
export interface IExportCsvButtonProps<TInput> {
  readonly exporter: UseMutationResult<ExportResult, Error, TInput>;
  /** What to export: the list's current search, filters and sort. */
  readonly input: TInput;
}

/**
 * Exports a list as CSV (MASTERPLAN 4.8, F3). Main asks where to save; the
 * result is a toast, and a cancelled dialog says nothing.
 */
export function ExportCsvButton<TInput>({
  exporter,
  input,
}: IExportCsvButtonProps<TInput>): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <Button
      variant="outline"
      disabled={exporter.isPending}
      onClick={() => {
        exporter.mutate(input, {
          onSuccess: (result) => {
            if (result.saved) {
              showToast({ type: "success", title: t("app:csv.saved") });
            }
          },
          onError: (error) => {
            showToast({
              type: "error",
              title: t(`errors:${errorCodeOf(error)}`),
              link: errorToastLink(errorCodeOf(error), t),
            });
          },
        });
      }}
    >
      {exporter.isPending ? <Spinner /> : <DownloadIcon aria-hidden="true" />}
      {t("app:csv.export")}
    </Button>
  );
}
