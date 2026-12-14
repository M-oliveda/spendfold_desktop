import { LayoutDashboardIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";

/**
 * The dashboard (F1). A placeholder until Phase 8 builds it (owner
 * decision, Phase 4: only built routes are linked).
 */
export function DashboardPage(): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <LayoutDashboardIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{t("common:nav.dashboard")}</EmptyTitle>
        <EmptyDescription>{t("app:dashboard.placeholder")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
