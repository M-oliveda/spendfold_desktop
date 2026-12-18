import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart.tsx";
import { cn } from "@/lib/utils.ts";
import { toDecimalString } from "@shared/money.ts";

import type { MinorAmount } from "@shared/money.ts";

/** One bar: what it is and its exact total. */
export interface ITotalsDatum {
  readonly key: string;
  /** The bar's name on its axis and in the tooltip. */
  readonly label: string;
  readonly totalMinor: MinorAmount;
  /** The exact total, formatted (`formatMoney`), for the tooltip. */
  readonly formatted: string;
}

/** Props of {@link TotalsChart}. */
export interface ITotalsChartProps {
  readonly data: readonly ITotalsDatum[];
  /** Columns (months, oldest first) or horizontal bars (largest first). */
  readonly layout: "columns" | "bars";
  /** What the chart shows. */
  readonly label: string;
  /**
   * Lists every value for screen readers, when no table beside the chart
   * holds them (the dashboard's trend).
   */
  readonly listValues?: boolean;
  readonly currency: string;
  /** The OS regional format (D13), for the amount axis. */
  readonly locale: string;
  readonly className?: string;
}

interface IPlotted extends ITotalsDatum {
  /** The total in major units, for drawing only: labels use `formatted`. */
  readonly value: number;
}

/** The amount axis's labels: short amounts in the regional format (`$1.2K`). */
export function amountTicks(
  currency: string,
  locale: string
): (value: number) => string {
  const compact = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    notation: "compact",
  });
  return (value) => compact.format(value);
}

/**
 * The tooltip's text of a hovered datum: Recharts hands back the plotted
 * object itself, so it is found by identity (anything else shows nothing).
 */
export function tooltipText(
  plotted: readonly ITotalsDatum[]
): (datum: unknown) => { readonly label: string; readonly value: string } {
  return (datum) => {
    const shown = plotted.find((item) => item === datum);
    return {
      label: shown?.label ?? "",
      value: shown?.formatted ?? "",
    };
  };
}

/**
 * Totals as bars in one color (`chart-1`, owner decision, Phase 8): months
 * as columns, families or classes as horizontal bars. Drawing uses floats
 * (a pixel never needs more), while every number shown is the exact,
 * formatted total. Assistive technology gets the figure's label and the
 * values from the table next to it, or from a list here (`listValues`);
 * the drawing and its tooltip are for sight and pointers only, and nothing
 * animates.
 */
export function TotalsChart({
  data,
  layout,
  label,
  listValues = false,
  currency,
  locale,
  className,
}: ITotalsChartProps): React.JSX.Element {
  const { t } = useTranslation();
  const plotted: IPlotted[] = data.map((datum) => ({
    ...datum,
    value: Number(toDecimalString(datum.totalMinor, currency)),
  }));
  const amountTick = amountTicks(currency, locale);
  const bars = layout === "bars";
  return (
    <figure
      aria-label={label}
      className={cn("m-0", className)}
    >
      {listValues ? (
        <ul className="sr-only">
          {data.map((datum) => (
            <li key={datum.key}>
              {t("app:chart.value", {
                label: datum.label,
                value: datum.formatted,
              })}
            </li>
          ))}
        </ul>
      ) : null}
      <ChartContainer
        aria-hidden="true"
        className={cn("w-full", bars ? "aspect-auto" : "aspect-[3/1]")}
        style={bars ? { height: `${String(48 + data.length * 32)}px` } : {}}
      >
        <BarChart
          data={plotted}
          layout={bars ? "vertical" : "horizontal"}
          accessibilityLayer={false}
          margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
        >
          <CartesianGrid
            vertical={bars}
            horizontal={!bars}
          />
          {bars ? (
            <>
              <XAxis
                type="number"
                tickFormatter={amountTick}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={140}
                tickLine={false}
                axisLine={false}
              />
            </>
          ) : (
            <>
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={amountTick}
                tickLine={false}
                axisLine={false}
                // Fits the widest label, which depends on the locale
                // (`10 mil M US$`): Recharts 3 measures the ticks.
                width="auto"
              />
            </>
          )}
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent format={tooltipText(plotted)} />}
          />
          <Bar
            dataKey="value"
            fill="var(--color-chart-1)"
            radius={4}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
    </figure>
  );
}
