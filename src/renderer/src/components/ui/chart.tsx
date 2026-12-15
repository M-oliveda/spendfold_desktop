import * as RechartsPrimitive from "recharts";

import { cn } from "@/lib/utils.ts";

// origin-ui 1.3.1 `chart.tsx`, adapted for the strict CSP (ADR 0005):
// origin-ui's `ChartStyle` writes the series colors into a `<style>`
// element, which `style-src 'self'` blocks, so it is left out. Series take
// a token directly (`fill="var(--color-chart-1)"`), which Recharts sets
// through the CSSOM. Spendfold draws one series per chart (owner decision,
// Phase 8), so the legend is not copied and the tooltip shows one value.

const INITIAL_DIMENSION = { width: 320, height: 200 } as const;

/** The props of {@link ChartContainer}. */
export interface IChartContainerProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  readonly children: React.ComponentProps<
    typeof RechartsPrimitive.ResponsiveContainer
  >["children"];
  readonly initialDimension?: {
    readonly width: number;
    readonly height: number;
  };
}

/** Sizes a Recharts chart to its box and themes its axes and grid. */
export function ChartContainer({
  className,
  children,
  initialDimension = INITIAL_DIMENSION,
  ...props
}: IChartContainerProps): React.JSX.Element {
  return (
    <div
      data-slot="chart"
      className={cn(
        "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-layer]:outline-hidden [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-surface]:outline-hidden",
        className
      )}
      {...props}
    >
      <RechartsPrimitive.ResponsiveContainer
        initialDimension={initialDimension}
      >
        {children}
      </RechartsPrimitive.ResponsiveContainer>
    </div>
  );
}

/** Recharts' tooltip, to pair with {@link ChartTooltipContent}. */
export const ChartTooltip = RechartsPrimitive.Tooltip;

/** The props of {@link ChartTooltipContent}. */
export interface IChartTooltipContentProps {
  readonly active?: boolean;
  readonly payload?: readonly { readonly payload?: unknown }[];
  /** The label and value of the hovered datum, already formatted. */
  readonly format: (datum: unknown) => {
    readonly label: string;
    readonly value: string;
  };
}

/** The hovered bar's label and value, in origin-ui's tooltip style. */
export function ChartTooltipContent({
  active,
  payload,
  format,
}: IChartTooltipContentProps): React.JSX.Element | null {
  const datum = payload?.[0]?.payload;
  if (active !== true || datum === undefined) {
    return null;
  }
  const { label, value } = format(datum);
  return (
    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <div className="font-medium">{label}</div>
      <div className="font-mono font-medium text-foreground tabular-nums">
        {value}
      </div>
    </div>
  );
}
