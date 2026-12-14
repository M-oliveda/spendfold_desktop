import { HomeIcon, RotateCcwIcon, TriangleAlertIcon } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useRouteError } from "react-router";

import { Button } from "@/components/ui/button.tsx";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import { buttonVariants } from "@/lib/button-variants.ts";
import { IpcError } from "@/lib/ipc.ts";

/**
 * What the log may hold about a render error: its kind and error code,
 * never its message, which could contain user data (MASTERPLAN 4.11).
 */
export function describeError(error: unknown): Record<string, string> {
  if (error instanceof IpcError) {
    return { name: error.name, code: error.code };
  }
  if (error instanceof Error) {
    return { name: error.name };
  }
  return { name: typeof error };
}

/**
 * The recovery screen when a screen fails to render (MASTERPLAN 4.11): the
 * error goes to the log through `log:write`, and the user can reload or go
 * back to the dashboard. The shell is gone at this point, so the screen
 * stands alone.
 */
export function RouteError(): React.JSX.Element {
  const error = useRouteError();
  const { t } = useTranslation();

  useEffect(() => {
    void window.spendfold.log.write({
      level: "error",
      message: "a screen failed to render",
      context: describeError(error),
    });
  }, [error]);

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Empty role="alert">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TriangleAlertIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{t("app:crash.title")}</EmptyTitle>
          <EmptyDescription>{t("errors:SPF-9001")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row justify-center">
          <Button
            onClick={() => {
              window.location.reload();
            }}
          >
            <RotateCcwIcon aria-hidden="true" />
            {t("app:crash.reload")}
          </Button>
          <Link
            to="/"
            className={buttonVariants({ variant: "outline" })}
          >
            <HomeIcon aria-hidden="true" />
            {t("app:shell.goToDashboard")}
          </Link>
        </EmptyContent>
      </Empty>
    </main>
  );
}
