import { Loader2Icon } from "lucide-react";

import { cn } from "@/lib/utils.ts";

/** Props of {@link Spinner}. */
export interface ISpinnerProps {
  /** Renders nothing when `false`, such as while a form is not saving. */
  readonly visible?: boolean;
  /** Hide it from screen readers when a button's text already says it. */
  readonly decorative?: boolean;
  readonly className?: string;
}

/**
 * A busy indicator (origin-ui 1.3.1). It does not spin with reduced motion
 * (MASTERPLAN 4.13).
 */
export function Spinner({
  visible = true,
  decorative = true,
  className,
}: ISpinnerProps): React.JSX.Element | null {
  if (!visible) {
    return null;
  }
  return (
    <Loader2Icon
      aria-hidden={decorative}
      data-slot="spinner"
      className={cn(
        "size-4 animate-spin motion-reduce:animate-none",
        className
      )}
    />
  );
}
