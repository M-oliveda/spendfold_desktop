import { cn } from "@/lib/utils.ts";

import type { ComponentProps } from "react";

/** A table in a scrolling frame (origin-ui 1.3.1). */
export function Table({
  className,
  ...props
}: ComponentProps<"table">): React.JSX.Element {
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto rounded-lg ring-1 ring-foreground/10"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  );
}

/** The header rows of a {@link Table}. */
export function TableHeader({
  className,
  ...props
}: ComponentProps<"thead">): React.JSX.Element {
  return (
    <thead
      data-slot="table-header"
      className={cn("bg-muted/50 [&_tr]:border-b", className)}
      {...props}
    />
  );
}

/** The body rows of a {@link Table}. */
export function TableBody({
  className,
  ...props
}: ComponentProps<"tbody">): React.JSX.Element {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  );
}

/** A row of a {@link Table}. */
export function TableRow({
  className,
  ...props
}: ComponentProps<"tr">): React.JSX.Element {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors duration-150 hover:bg-muted/40",
        className
      )}
      {...props}
    />
  );
}

/** A column header of a {@link Table}. */
export function TableHead({
  className,
  ...props
}: ComponentProps<"th">): React.JSX.Element {
  return (
    <th
      data-slot="table-head"
      scope="col"
      className={cn(
        "h-10 px-3 text-left align-middle text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase",
        className
      )}
      {...props}
    />
  );
}

/** A cell of a {@link Table}. */
export function TableCell({
  className,
  ...props
}: ComponentProps<"td">): React.JSX.Element {
  return (
    <td
      data-slot="table-cell"
      className={cn("px-3 py-2.5 align-middle whitespace-nowrap", className)}
      {...props}
    />
  );
}

/** The accessible name of a {@link Table}; visually hidden by the caller if needed. */
export function TableCaption({
  className,
  ...props
}: ComponentProps<"caption">): React.JSX.Element {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}
