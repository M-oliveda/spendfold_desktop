import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card.tsx";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { useRegional } from "@/hooks/use-regional.ts";
import { formatIsoDate } from "@shared/dates.ts";
import { formatMoney } from "@shared/money.ts";
import { formatBasisPoints } from "@shared/ratios.ts";

import type {
  Dashboard,
  DashboardRanked,
  RecentExpense,
} from "@shared/schemas/dashboard.ts";
import type { ReactNode } from "react";

/** A card with a heading (`h2`: the page's `h1` is the screen name). */
export function DashboardCard({
  title,
  description,
  children,
}: {
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
}): React.JSX.Element {
  return (
    <Card>
      <CardHeader>
        <h2 className="font-heading text-base leading-snug font-medium">
          {title}
        </h2>
        {description === undefined ? null : (
          <CardDescription>{description}</CardDescription>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** The arrow of each direction of change. */
const CHANGE_ICONS = {
  up: ArrowUpIcon,
  down: ArrowDownIcon,
  same: ArrowRightIcon,
} as const;

/**
 * The change against the previous month up to the same day, as an arrow and
 * words, never color alone (MASTERPLAN 4.13).
 */
function Change({
  basisPoints,
}: {
  readonly basisPoints: number | null;
}): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  if (basisPoints === null) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("app:dashboard.change.none")}
      </p>
    );
  }
  let direction: keyof typeof CHANGE_ICONS = "same";
  if (basisPoints > 0) {
    direction = "up";
  } else if (basisPoints < 0) {
    direction = "down";
  }
  const Icon = CHANGE_ICONS[direction];
  return (
    <p className="flex items-center gap-1 text-sm">
      <Icon
        aria-hidden="true"
        className="size-4"
      />
      {t(`app:dashboard.change.${direction}`, {
        percent: formatBasisPoints(Math.abs(basisPoints), locale),
      })}
    </p>
  );
}

/**
 * This month so far, the previous month up to the same day with the change,
 * and the whole previous month (owner decision, Phase 8).
 */
export function MonthStats({
  dashboard,
  currency,
}: {
  readonly dashboard: Dashboard;
  readonly currency: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const formatNumber = useNumberFormat();
  const money = (minor: string): string => formatMoney(minor, currency, locale);
  const range = (period: Dashboard["month"]): string =>
    t("app:dashboard.range", {
      from: formatIsoDate(period.from, locale),
      to: formatIsoDate(period.to, locale),
    });
  const count = (period: Dashboard["month"]): string =>
    t("app:dashboard.count", {
      count: period.count,
      formatted: formatNumber(period.count),
    });
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <DashboardCard
        title={t("app:dashboard.month.title")}
        description={range(dashboard.month)}
      >
        <p className="font-heading text-2xl font-semibold tabular-nums">
          {money(dashboard.month.totalMinor)}
        </p>
        <p className="text-sm text-muted-foreground">
          {count(dashboard.month)}
        </p>
      </DashboardCard>
      <DashboardCard
        title={t("app:dashboard.previousToDate.title")}
        description={range(dashboard.previousToDate)}
      >
        <p className="font-heading text-2xl font-semibold tabular-nums">
          {money(dashboard.previousToDate.totalMinor)}
        </p>
        <Change basisPoints={dashboard.changeBasisPoints} />
      </DashboardCard>
      <DashboardCard
        title={t("app:dashboard.previousMonth.title")}
        description={range(dashboard.previousMonth)}
      >
        <p className="font-heading text-2xl font-semibold tabular-nums">
          {money(dashboard.previousMonth.totalMinor)}
        </p>
        <p className="text-sm text-muted-foreground">
          {count(dashboard.previousMonth)}
        </p>
      </DashboardCard>
    </div>
  );
}

/**
 * The month's largest families or classes, each a link to the Expenses
 * list of this month filtered to it.
 */
export function TopList({
  title,
  items,
  kind,
  currency,
}: {
  readonly title: string;
  readonly items: readonly DashboardRanked[];
  readonly kind: "family" | "class";
  readonly currency: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  return (
    <DashboardCard title={title}>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("app:dashboard.nothingThisMonth")}
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-baseline justify-between gap-3"
            >
              <span className="min-w-0">
                <Link
                  to={`/expenses?${kind === "family" ? "familyId" : "classId"}=${String(item.id)}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {item.name}
                </Link>
                {item.familyName === null ? null : (
                  <span className="block text-xs text-muted-foreground">
                    {item.familyName}
                  </span>
                )}
              </span>
              <span className="text-end text-sm tabular-nums">
                {formatMoney(item.totalMinor, currency, locale)}
                <span className="block text-xs text-muted-foreground">
                  {formatBasisPoints(item.shareBasisPoints, locale)}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );
}

/** The latest expenses, dated today or earlier. */
export function RecentExpenses({
  items,
  currency,
}: {
  readonly items: readonly RecentExpense[];
  readonly currency: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  return (
    <DashboardCard title={t("app:dashboard.recent.title")}>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("app:dashboard.recent.empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-baseline justify-between gap-3"
            >
              <span className="min-w-0">
                <span className="block font-medium">
                  {t("app:dashboard.recent.item", {
                    className: item.className,
                    familyName: item.familyName,
                  })}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {formatIsoDate(item.spentOn, locale)}
                </span>
              </span>
              <span className="text-sm tabular-nums">
                {formatMoney(item.amountMinor, currency, locale)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link
        to="/expenses"
        className="mt-3 inline-block text-sm font-medium underline-offset-4 hover:underline"
      >
        {t("app:dashboard.recent.all")}
      </Link>
    </DashboardCard>
  );
}
