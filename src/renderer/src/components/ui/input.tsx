import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "@/lib/utils.ts";

import type { ComponentProps } from "react";

/** Props of {@link Input}. */
export type InputProps = Omit<ComponentProps<"input">, "size">;

/**
 * A text input in the origin-ui styles (origin-ui 1.3.1, default variant
 * and size only). `aria-invalid` shows the error state.
 */
export function Input({ className, ...props }: InputProps): React.JSX.Element {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none placeholder:text-muted-foreground hover:border-ring/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 sm:h-9 md:text-sm lg:h-10 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  );
}
