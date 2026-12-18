import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { MoneyValue, ShortenedText } from "@/components/data/money-value.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card.tsx";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { useRegional } from "@/hooks/use-regional.ts";
import { cn } from "@/lib/utils.ts";
import { formatIsoDate } from "@shared/dates.ts";
import {
  formatBasisPoints,
  formatShare,
  MAX_SHOWN_CHANGE_BASIS_POINTS,
} from "@shared/ratios.ts";

import type {
  Dashboard,
  DashboardRanked,
  RecentExpense,
} from "@shared/schemas/dashboard.ts";
import type { ReactNode } from "react";

/**
 * A card with a heading (`h2`: the page's `h1` is the screen name). It is a
 * size container, so what it holds fits its own width, not the window's.
 */
export function DashboardCard({
  title,
  description,
  className,
  children,
}: {
  readonly title: string;
  readonly description?: string;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}): React.JSX.Element {
  return (
    <Card className={cn("@container min-w-0", className)}>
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
  const exact = t(`app:dashboard.change.${direction}`, {
    percent: formatBasisPoints(Math.abs(basisPoints), locale),
  });
  // Amounts are never negative, so only a rise can pass 999 %.
  const shown =
    basisPoints > MAX_SHOWN_CHANGE_BASIS_POINTS
      ? t("app:dashboard.change.upMany", {
          percent: formatBasisPoints(MAX_SHOWN_CHANGE_BASIS_POINTS, locale, 0),
        })
      : exact;
  return (
    <p className="flex items-start gap-1 text-sm">
      <Icon
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0"
      />
      <ShortenedText
        shown={shown}
        exact={exact}
        className="min-w-0"
      />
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
  const money = (minor: string): React.JSX.Element => (
    <p className="font-heading text-xl font-semibold @xs:text-2xl @md:text-3xl">
      <MoneyValue
        minor={minor}
        currency={currency}
      />
    </p>
  );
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
    <div className="grid gap-4 @2xl:grid-cols-3">
      <DashboardCard
        title={t("app:dashboard.month.title")}
        description={range(dashboard.month)}
      >
        {money(dashboard.month.totalMinor)}
        <p className="text-sm text-muted-foreground">
          {count(dashboard.month)}
        </p>
      </DashboardCard>
      <DashboardCard
        title={t("app:dashboard.previousToDate.title")}
        description={range(dashboard.previousToDate)}
      >
        {money(dashboard.previousToDate.totalMinor)}
        <Change basisPoints={dashboard.changeBasisPoints} />
      </DashboardCard>
      <DashboardCard
        title={t("app:dashboard.previousMonth.title")}
        description={range(dashboard.previousMonth)}
      >
        {money(dashboard.previousMonth.totalMinor)}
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
              <span className="shrink-0 text-end text-sm tabular-nums">
                <MoneyValue
                  minor={item.totalMinor}
                  currency={currency}
                />
                <span className="block text-xs text-muted-foreground">
                  {formatShare(
                    item.shareBasisPoints,
                    item.totalMinor,
                    locale,
                    (percent) => t("app:share.hidden", { percent })
                  )}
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
  className,
}: {
  readonly items: readonly RecentExpense[];
  readonly currency: string;
  readonly className?: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  return (
    <DashboardCard
      title={t("app:dashboard.recent.title")}
      className={className}
    >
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
              <MoneyValue
                minor={item.amountMinor}
                currency={currency}
                className="shrink-0 text-sm"
              />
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
