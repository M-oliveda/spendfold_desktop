import { useTranslation } from "react-i18next";

import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { useRegional } from "@/hooks/use-regional.ts";
import { averageMinor, formatMoney } from "@shared/money.ts";

import type { ExpenseSummary } from "@shared/schemas/expense.ts";

/**
 * The totals of every expense matching the filters, not only the page shown
 * (MASTERPLAN 4.6): count, total, average, smallest and largest. Sums come
 * from SQL; the average is rounded half to even here (MASTERPLAN 4.7).
 */
export function SummaryBar({
  summary,
  currency,
}: {
  readonly summary: ExpenseSummary;
  readonly currency: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const formatNumber = useNumberFormat();
  const money = (minor: number | bigint | string | null): string =>
    minor === null ? "—" : formatMoney(minor, currency, locale);
  const items: readonly (readonly [string, string])[] = [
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
      className="rounded-lg border bg-muted/30 p-3"
    >
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {items.map(([term, value]) => (
          <div
            key={term}
            className="flex flex-col gap-0.5"
          >
            <dt className="text-xs text-muted-foreground">{term}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
