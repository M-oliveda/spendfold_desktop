import { CircleAlertIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { errorCodeOf } from "@/lib/errors.ts";

/**
 * A failed call's translated message above a form's buttons; announced
 * when it appears (`role="alert"`). Renders nothing without an error.
 */
export function FormError({
  error,
}: {
  readonly error: Error | null;
}): React.JSX.Element | null {
  const { t } = useTranslation();
  if (error === null) {
    return null;
  }
  return (
    <Alert variant="destructive">
      <CircleAlertIcon aria-hidden="true" />
      <AlertDescription>{t(`errors:${errorCodeOf(error)}`)}</AlertDescription>
    </Alert>
  );
}
