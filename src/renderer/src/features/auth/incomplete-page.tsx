import { FolderXIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert.tsx";
import { ErrorHelpLink } from "@/features/help/error-help-link.tsx";
import { ERROR_CODES } from "@shared/errors.ts";

import { AuthLayout } from "./auth-layout.tsx";

/**
 * Shown when the data folder has only one of its two files (SPF-1006).
 * Spendfold never repairs it on its own, so nothing is ever deleted.
 */
export function IncompletePage(): React.JSX.Element {
  const { t } = useTranslation();
  const code = ERROR_CODES.DATA_FOLDER_INCOMPLETE;
  return (
    <AuthLayout>
      <Alert variant="destructive">
        <FolderXIcon aria-hidden="true" />
        <AlertTitle>{t("app:incomplete.title")}</AlertTitle>
        <AlertDescription>
          <p>{t(`errors:${code}`)}</p>
          <ErrorHelpLink code={code} />
        </AlertDescription>
      </Alert>
    </AuthLayout>
  );
}
