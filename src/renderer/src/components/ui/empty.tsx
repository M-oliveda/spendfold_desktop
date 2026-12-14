import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils.ts";

import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

/** An empty, placeholder or error state (origin-ui 1.3.1). */
export function Empty({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="empty"
      className={cn(
        "flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-xl border-dashed p-6 text-center text-balance",
        className
      )}
      {...props}
    />
  );
}

/** The icon, title and description block of {@link Empty}. */
export function EmptyHeader({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="empty-header"
      className={cn("flex max-w-sm flex-col items-center gap-2", className)}
      {...props}
    />
  );
}

const emptyMediaVariants = cva(
  "mb-2 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        icon: "flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

/** Props of {@link EmptyMedia}. */
export type EmptyMediaProps = ComponentProps<"div"> &
  VariantProps<typeof emptyMediaVariants>;

/** The icon of {@link Empty}. */
export function EmptyMedia({
  className,
  variant = "default",
  ...props
}: EmptyMediaProps): React.JSX.Element {
  return (
    <div
      data-slot="empty-icon"
      data-variant={variant}
      className={cn(emptyMediaVariants({ variant, className }))}
      {...props}
    />
  );
}

/**
 * The title of {@link Empty}. A heading, so screen readers can jump to it;
 * origin-ui renders a `div`.
 */
export function EmptyTitle({
  className,
  children,
  ...props
}: ComponentProps<"h2">): React.JSX.Element {
  return (
    <h2
      data-slot="empty-title"
      className={cn(
        "font-heading text-sm font-medium tracking-tight",
        className
      )}
      {...props}
    >
      {children}
    </h2>
  );
}

/** The description of {@link Empty}. */
export function EmptyDescription({
  className,
  ...props
}: ComponentProps<"p">): React.JSX.Element {
  return (
    <p
      data-slot="empty-description"
      className={cn(
        "text-sm/relaxed text-muted-foreground [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary",
        className
      )}
      {...props}
    />
  );
}

/** Actions below the header of {@link Empty}. */
export function EmptyContent({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="empty-content"
      className={cn(
        "flex w-full max-w-sm min-w-0 flex-col items-center gap-2.5 text-sm text-balance",
        className
      )}
      {...props}
    />
  );
}
