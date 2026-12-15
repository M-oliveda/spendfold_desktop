import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils.ts";

import { Button } from "./button.tsx";
import { Input } from "./input.tsx";

import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

/**
 * An input with add-ons (origin-ui 1.3.1): the money field's currency and
 * the class picker's button. The textarea variant is not copied.
 */
export function InputGroup({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        "group/input-group relative flex h-8 w-full min-w-0 items-center rounded-lg border border-input transition-colors outline-none hover:border-ring/50 in-data-[slot=combobox-content]:focus-within:border-inherit in-data-[slot=combobox-content]:focus-within:ring-0 has-disabled:bg-input/50 has-disabled:opacity-50 has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-3 has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50 has-[[data-slot][aria-invalid=true]]:border-destructive has-[[data-slot][aria-invalid=true]]:ring-3 has-[[data-slot][aria-invalid=true]]:ring-destructive/20 sm:h-9 lg:h-10 dark:bg-input/30 dark:has-disabled:bg-input/80 dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40 has-[>[data-align=inline-end]]:[&>input]:pr-1.5 has-[>[data-align=inline-start]]:[&>input]:pl-1.5",
        className
      )}
      {...props}
    />
  );
}

const inputGroupAddonVariants = cva(
  "flex h-auto cursor-text items-center justify-center gap-2 py-1.5 text-sm font-medium text-muted-foreground select-none group-data-[disabled=true]/input-group:opacity-50 [&>svg:not([class*='size-'])]:size-4",
  {
    variants: {
      align: {
        "inline-start": "order-first pl-2 has-[>button]:-ml-[0.3rem]",
        "inline-end": "order-last pr-2 has-[>button]:-mr-[0.3rem]",
      },
    },
    defaultVariants: { align: "inline-start" },
  }
);

/**
 * Text or a button before or after the input. origin-ui's click-to-focus
 * on the add-on is not copied: a click handler on a non-interactive element
 * fails the accessibility lint, and the field's label focuses the input.
 */
export function InputGroupAddon({
  className,
  align = "inline-start",
  ...props
}: ComponentProps<"div"> &
  VariantProps<typeof inputGroupAddonVariants>): React.JSX.Element {
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      {...props}
    />
  );
}

const inputGroupButtonVariants = cva(
  "flex items-center gap-2 text-sm shadow-none",
  {
    variants: {
      size: {
        sm: "h-6 gap-1 rounded-[calc(var(--radius)-3px)] px-1.5 [&>svg:not([class*='size-'])]:size-3.5",
        "icon-sm":
          "size-6 rounded-[calc(var(--radius)-3px)] p-0 has-[>svg]:p-0",
      },
    },
    defaultVariants: { size: "sm" },
  }
);

/** A small button inside an add-on. */
export function InputGroupButton({
  className,
  type = "button",
  variant = "ghost",
  size = "sm",
  ...props
}: Omit<ComponentProps<typeof Button>, "size" | "type"> &
  VariantProps<typeof inputGroupButtonVariants> & {
    readonly type?: "button" | "submit" | "reset";
  }): React.JSX.Element {
  return (
    <Button
      type={type}
      data-size={size}
      variant={variant}
      className={cn(inputGroupButtonVariants({ size }), className)}
      {...props}
    />
  );
}

/** Plain text in an add-on, such as a currency code. */
export function InputGroupText({
  className,
  ...props
}: ComponentProps<"span">): React.JSX.Element {
  return (
    <span
      className={cn(
        "flex items-center gap-2 px-2 text-sm text-muted-foreground [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  );
}

/** The input of an {@link InputGroup}. */
export function InputGroupInput({
  className,
  ...props
}: Omit<ComponentProps<"input">, "size">): React.JSX.Element {
  return (
    <Input
      data-slot="input-group-control"
      className={cn(
        "flex-1 rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:ring-0 disabled:bg-transparent aria-invalid:ring-0 dark:bg-transparent dark:disabled:bg-transparent",
        className
      )}
      {...props}
    />
  );
}
