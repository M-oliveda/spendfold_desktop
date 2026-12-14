import { Button as ButtonPrimitive } from "@base-ui/react/button";

import { buttonVariants } from "@/lib/button-variants.ts";
import { cn } from "@/lib/utils.ts";

import type { VariantProps } from "class-variance-authority";

/** Props of {@link Button}. */
export type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants>;

/** A button in the origin-ui styles (origin-ui 1.3.1). */
export function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonProps): React.JSX.Element {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
