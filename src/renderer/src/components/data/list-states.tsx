import { useTranslation } from "react-i18next";

import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { ErrorHelpLink } from "@/features/help/error-help-link.tsx";
import { errorCodeOf } from "@/lib/errors.ts";

import type { ReactNode } from "react";

/** A list that is loading (MASTERPLAN 4.13: every data screen has one). */
export function ListLoading({
  label,
}: {
  readonly label: string;
}): React.JSX.Element {
  return (
    <p
      role="status"
      className="flex items-center gap-2 text-sm text-muted-foreground"
    >
      <Spinner />
      {label}
    </p>
  );
}

/** A list that failed to load, with its translated error and a retry. */
export function ListError({
  error,
  onRetry,
}: {
  readonly error: Error;
  readonly onRetry: () => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <Alert variant="destructive">
      <AlertDescription className="flex flex-wrap items-center gap-3">
        {t(`errors:${errorCodeOf(error)}`)}
        <ErrorHelpLink code={errorCodeOf(error)} />
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
        >
          {t("app:table.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}

/** A list with no rows: nothing yet, or nothing matching the search. */
export function ListEmpty({
  title,
  description,
  action,
}: {
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
}): React.JSX.Element {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action}
    </Empty>
  );
}
