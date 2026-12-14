import { cn } from "@/lib/utils.ts";

import type { ComponentProps } from "react";

/** Props of {@link Label}: the control it names is required. */
export type LabelProps = ComponentProps<"label"> & {
  readonly htmlFor: string;
};

/** A form label (origin-ui 1.3.1), always tied to its control by id. */
export function Label({
  className,
  htmlFor,
  ...props
}: LabelProps): React.JSX.Element {
  return (
    <label
      data-slot="label"
      htmlFor={htmlFor}
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}
