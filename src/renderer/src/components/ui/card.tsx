import { cn } from "@/lib/utils.ts";

import type { ComponentProps } from "react";

/** A card (origin-ui 1.3.1). */
export function Card({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="card"
      className={cn(
        "group/card flex flex-col gap-4 overflow-hidden rounded-xl bg-card py-4 text-sm text-card-foreground shadow-sm ring-1 ring-foreground/10 transition-shadow duration-200 has-data-[slot=card-footer]:pb-0",
        className
      )}
      {...props}
    />
  );
}

/** The title and description block of a {@link Card}. */
export function CardHeader({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="card-header"
      className={cn("grid auto-rows-min items-start gap-1 px-4", className)}
      {...props}
    />
  );
}

/** The title of a {@link Card}: a heading, so screen readers can jump to it. */
export function CardTitle({
  className,
  children,
  ...props
}: ComponentProps<"h1">): React.JSX.Element {
  return (
    <h1
      data-slot="card-title"
      className={cn(
        "font-heading text-base leading-snug font-medium",
        className
      )}
      {...props}
    >
      {children}
    </h1>
  );
}

/** The description of a {@link Card}. */
export function CardDescription({
  className,
  ...props
}: ComponentProps<"p">): React.JSX.Element {
  return (
    <p
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

/** The body of a {@link Card}. */
export function CardContent({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="card-content"
      className={cn("px-4", className)}
      {...props}
    />
  );
}

/** The actions row of a {@link Card}. */
export function CardFooter({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center rounded-b-xl border-t bg-muted/40 p-4",
        className
      )}
      {...props}
    />
  );
}
