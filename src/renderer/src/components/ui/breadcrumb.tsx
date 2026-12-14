import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { ChevronRightIcon } from "lucide-react";

import { cn } from "@/lib/utils.ts";

import type { ComponentProps } from "react";

/** Props of {@link Breadcrumb}: the translated name of the trail. */
export type BreadcrumbProps = ComponentProps<"nav"> & {
  readonly "aria-label": string;
};

/**
 * A breadcrumb trail (origin-ui 1.3.1). The label is required, because
 * origin-ui's English "breadcrumb" cannot be translated.
 */
export function Breadcrumb({
  className,
  ...props
}: BreadcrumbProps): React.JSX.Element {
  return (
    <nav
      data-slot="breadcrumb"
      className={cn(className)}
      {...props}
    />
  );
}

/** The ordered list of {@link Breadcrumb}. */
export function BreadcrumbList({
  className,
  ...props
}: ComponentProps<"ol">): React.JSX.Element {
  return (
    <ol
      data-slot="breadcrumb-list"
      className={cn(
        "flex flex-wrap items-center gap-1.5 text-sm wrap-break-word text-muted-foreground",
        className
      )}
      {...props}
    />
  );
}

/** One step of {@link Breadcrumb}. */
export function BreadcrumbItem({
  className,
  ...props
}: ComponentProps<"li">): React.JSX.Element {
  return (
    <li
      data-slot="breadcrumb-item"
      className={cn("inline-flex items-center gap-1", className)}
      {...props}
    />
  );
}

/** A step that links to its screen; `render` swaps in a router link. */
export function BreadcrumbLink({
  className,
  render,
  ...props
}: useRender.ComponentProps<"a">): React.ReactElement {
  return useRender({
    defaultTagName: "a",
    props: mergeProps<"a">(
      { className: cn("transition-colors hover:text-foreground", className) },
      props
    ),
    render,
    state: { slot: "breadcrumb-link" },
  });
}

/** The current screen, the last step. */
export function BreadcrumbPage({
  className,
  ...props
}: ComponentProps<"span">): React.JSX.Element {
  return (
    <span
      data-slot="breadcrumb-page"
      aria-current="page"
      className={cn("font-normal text-foreground", className)}
      {...props}
    />
  );
}

/** The chevron between two steps, hidden from screen readers. */
export function BreadcrumbSeparator({
  children,
  className,
  ...props
}: ComponentProps<"li">): React.JSX.Element {
  return (
    <li
      data-slot="breadcrumb-separator"
      role="presentation"
      aria-hidden="true"
      className={cn("[&>svg]:size-3.5", className)}
      {...props}
    >
      {children ?? <ChevronRightIcon />}
    </li>
  );
}
