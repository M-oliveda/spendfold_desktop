import { PlusIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import {
  ListEmpty,
  ListError,
  ListLoading,
} from "@/components/data/list-states.tsx";
import { TotalsChart } from "@/components/data/totals-chart.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useSessionUser } from "@/features/auth/hooks.ts";
import { useRegional } from "@/hooks/use-regional.ts";
import { useSettings } from "@/hooks/use-settings.ts";
import { useUiStore } from "@/stores/ui.ts";
import { addMonths, formatMonth, toLocalIsoDate } from "@shared/dates.ts";
import { formatMoney } from "@shared/money.ts";
import { navRoute } from "@shared/navigation.ts";
import { hasRole } from "@shared/roles.ts";
import { DASHBOARD_TREND_MONTHS } from "@shared/schemas/dashboard.ts";

import {
  DashboardCard,
  MonthStats,
  RecentExpenses,
  TopList,
} from "./dashboard-parts.tsx";
import { useDashboard } from "./hooks.ts";

/**
 * The dashboard (F1, MASTERPLAN 4.6 `/`): this month so far against the
 * previous month, the month's largest families and classes, a 12-month
 * trend and the latest expenses (owner decision, Phase 8).
 */
export function DashboardPage(): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const navigate = useNavigate();
  const user = useSessionUser();
  const canEdit = user !== undefined && hasRole(user.role, "EDITOR");
  const requestNewExpense = useUiStore((state) => state.requestNewExpense);
  const today = toLocalIsoDate(new Date());
  const dashboard = useDashboard(today);
  const settings = useSettings();
  const currency = settings.data?.currency;

  function content(): React.JSX.Element {
    const error = dashboard.error ?? settings.error;
    if (error !== null) {
      return (
        <ListError
          error={error}
          onRetry={() => {
            void dashboard.refetch();
            void settings.refetch();
          }}
        />
      );
    }
    if (dashboard.data === undefined || currency === undefined) {
      return <ListLoading label={t("app:dashboard.loading")} />;
    }
    const data = dashboard.data;
    if (!data.hasExpenses) {
      return (
        <ListEmpty
          title={t("app:dashboard.empty.title")}
          description={t(
            canEdit
              ? "app:dashboard.empty.description"
              : "app:dashboard.empty.readOnly"
          )}
          action={
            canEdit ? (
              <Button
                onClick={() => {
                  requestNewExpense();
                  void navigate(navRoute("expenses").path);
                }}
              >
                <PlusIcon aria-hidden="true" />
                {t("app:expenses.create.action")}
              </Button>
            ) : undefined
          }
        />
      );
    }
    return (
      <div className="flex flex-col gap-4">
        <MonthStats
          dashboard={data}
          currency={currency}
        />
        <DashboardCard
          title={t("app:dashboard.trend.title")}
          description={t("app:dashboard.trend.description")}
        >
          <TotalsChart
            layout="columns"
            listValues
            label={t("app:dashboard.trend.chart", {
              from: formatMonth(
                addMonths(today, 1 - DASHBOARD_TREND_MONTHS).slice(0, 7),
                locale,
                "long"
              ),
              to: formatMonth(today.slice(0, 7), locale, "long"),
            })}
            currency={currency}
            locale={locale}
            data={data.trend.map((month) => ({
              key: month.month,
              label: formatMonth(month.month, locale),
              totalMinor: month.totalMinor,
              formatted: formatMoney(month.totalMinor, currency, locale),
            }))}
          />
        </DashboardCard>
        <div className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
          <TopList
            title={t("app:dashboard.topFamilies")}
            items={data.topFamilies}
            kind="family"
            currency={currency}
          />
          <TopList
            title={t("app:dashboard.topClasses")}
            items={data.topClasses}
            kind="class"
            currency={currency}
          />
          <RecentExpenses
            items={data.recent}
            currency={currency}
            className="@2xl:col-span-2 @5xl:col-span-1"
          />
        </div>
      </div>
    );
  }

  // A size container: the layout follows the room beside the sidebar,
  // not the window's width.
  return (
    <div className="@container flex flex-col gap-6">
      <h1 className="font-heading text-xl font-semibold">
        {t("common:nav.dashboard")}
      </h1>
      {content()}
    </div>
  );
}
