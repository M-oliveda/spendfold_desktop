import { useTranslation } from "react-i18next";

import { MoneyValue } from "@/components/data/money-value.tsx";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { averageMinor } from "@shared/money.ts";

import type { MinorAmount } from "@shared/money.ts";
import type { ExpenseSummary } from "@shared/schemas/expense.ts";
import type { ReactNode } from "react";

/**
 * The totals of every expense matching the filters, not only the page shown
 * (MASTERPLAN 4.6): count, total, average, smallest and largest. Sums come
 * from SQL; the average is rounded half to even here (MASTERPLAN 4.7).
 * Large amounts are shortened, with the exact one kept, and the columns
 * follow the bar's own width.
 */
export function SummaryBar({
  summary,
  currency,
}: {
  readonly summary: ExpenseSummary;
  readonly currency: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const formatNumber = useNumberFormat();
  const money = (minor: MinorAmount | null): ReactNode =>
    minor === null ? (
      "—"
    ) : (
      <MoneyValue
        minor={minor}
        currency={currency}
      />
    );
  const items: readonly (readonly [string, ReactNode])[] = [
    [t("app:expenses.summary.count"), formatNumber(summary.count)],
    [t("app:expenses.summary.total"), money(summary.totalMinor)],
    [
      t("app:expenses.summary.average"),
      money(
        summary.count === 0
          ? null
          : averageMinor(summary.totalMinor, summary.count)
      ),
    ],
    [t("app:expenses.summary.min"), money(summary.minMinor)],
    [t("app:expenses.summary.max"), money(summary.maxMinor)],
  ];
  return (
    <section
      aria-label={t("app:expenses.summary.label")}
      className="@container rounded-lg border bg-muted/30 p-3"
    >
      <dl className="grid grid-cols-2 gap-3 @lg:grid-cols-3 @2xl:grid-cols-5">
        {items.map(([term, value]) => (
          <div
            key={term}
            className="flex min-w-0 flex-col gap-0.5"
          >
            <dt className="text-xs text-muted-foreground">{term}</dt>
            <dd className="font-medium wrap-anywhere tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
