import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils.ts";

import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

const badgeVariants = cva(
  "inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap sm:h-[22px] sm:px-2.5 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border-border text-foreground",
        success: "bg-success/10 text-success dark:bg-success/20",
        destructive:
          "bg-destructive/10 text-destructive dark:bg-destructive/20",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

/** Props of {@link Badge}. */
export type BadgeProps = ComponentProps<"span"> &
  VariantProps<typeof badgeVariants>;

/**
 * A small label such as a role or a status (origin-ui 1.3.1). Its text
 * carries the meaning; the color only repeats it (MASTERPLAN 4.13).
 */
export function Badge({
  className,
  variant,
  ...props
}: BadgeProps): React.JSX.Element {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}
