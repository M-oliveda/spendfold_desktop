import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip.tsx";
import { useRegional } from "@/hooks/use-regional.ts";
import { cn } from "@/lib/utils.ts";
import {
  formatMoney,
  formatMoneyCompact,
  isCompactAmount,
} from "@shared/money.ts";

import type { MinorAmount } from "@shared/money.ts";

/** Props of {@link ShortenedText}. */
export interface IShortenedTextProps {
  /** What fits on screen. */
  readonly shown: string;
  /** The whole value, when `shown` leaves part of it out. */
  readonly exact: string;
  readonly className?: string;
}

/**
 * Text shortened to fit its place, with the whole value kept: in a tooltip
 * on hover and keyboard focus, and as the text screen readers read, since
 * tooltips are visual only (Base UI Tooltip, "Usage guidelines"). When
 * nothing was left out it is plain text.
 */
export function ShortenedText({
  shown,
  exact,
  className,
}: IShortenedTextProps): React.JSX.Element {
  if (shown === exact) {
    return <span className={className}>{exact}</span>;
  }
  return (
    <Tooltip>
      <TooltipTrigger
        // A button only so keyboard users reach the tooltip (Base UI's
        // default trigger); its name is the exact value.
        type="button"
        className={cn(
          "cursor-help rounded-sm text-inherit underline decoration-dotted decoration-from-font underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          className
        )}
      >
        <span aria-hidden="true">{shown}</span>
        <span className="sr-only">{exact}</span>
      </TooltipTrigger>
      <TooltipContent>{exact}</TooltipContent>
    </Tooltip>
  );
}

/** Props of {@link MoneyValue}. */
export interface IMoneyValueProps {
  readonly minor: MinorAmount;
  readonly currency: string;
  readonly className?: string;
}

/**
 * An amount on screen: exact (`$94,603.22`), or from a million major units
 * up shortened (`$10B`) with the exact amount kept ({@link ShortenedText}).
 */
export function MoneyValue({
  minor,
  currency,
  className,
}: IMoneyValueProps): React.JSX.Element {
  const { locale } = useRegional();
  const exact = formatMoney(minor, currency, locale);
  return (
    <ShortenedText
      shown={
        isCompactAmount(minor, currency)
          ? formatMoneyCompact(minor, currency, locale)
          : exact
      }
      exact={exact}
      className={cn("tabular-nums", className)}
    />
  );
}
