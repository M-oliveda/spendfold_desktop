import { HomeIcon, MapPinOffIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import { buttonVariants } from "@/lib/button-variants.ts";

/** Shown for a route that does not exist. */
export function NotFoundPage(): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MapPinOffIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{t("app:notFound.title")}</EmptyTitle>
        <EmptyDescription>{t("app:notFound.description")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link
          to="/"
          className={buttonVariants({ variant: "outline" })}
        >
          <HomeIcon aria-hidden="true" />
          {t("app:shell.goToDashboard")}
        </Link>
      </EmptyContent>
    </Empty>
  );
}
