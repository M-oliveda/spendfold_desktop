import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils.ts";

import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

const alertVariants = cva(
  "relative grid w-full gap-0.5 rounded-lg border border-l-4 px-3 py-3 text-left text-sm has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg]:text-current *:[svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "border-l-primary/60 bg-card text-card-foreground",
        // Text in the card's color, red on the border and icon only (owner
        // decision, Phase 10): red text fails WCAG AA on light backgrounds.
        destructive:
          "border-l-destructive bg-card text-card-foreground *:[svg]:text-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

/** Props of {@link Alert}. */
export type AlertProps = ComponentProps<"div"> &
  VariantProps<typeof alertVariants>;

/**
 * A message box (origin-ui 1.3.1). `role` defaults to `alert`, which
 * interrupts screen readers; pass `role="note"` for static warnings.
 */
export function Alert({
  className,
  variant,
  role = "alert",
  ...props
}: AlertProps): React.JSX.Element {
  return (
    <div
      data-slot="alert"
      role={role}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

/** The title of an {@link Alert}. */
export function AlertTitle({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "font-heading font-medium group-has-[>svg]/alert:col-start-2",
        className
      )}
      {...props}
    />
  );
}

/** The text of an {@link Alert}. */
export function AlertDescription({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="alert-description"
      className={cn("text-sm text-balance text-muted-foreground", className)}
      {...props}
    />
  );
}
