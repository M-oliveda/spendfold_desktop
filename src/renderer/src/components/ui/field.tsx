import { CircleAlertIcon } from "lucide-react";

import { cn } from "@/lib/utils.ts";

import { Label } from "./label.tsx";

import type { LabelProps } from "./label.tsx";
import type { ComponentProps } from "react";

/** A group of fields, such as a radio group with its legend (origin-ui). */
export function FieldSet({
  className,
  ...props
}: ComponentProps<"fieldset">): React.JSX.Element {
  return (
    <fieldset
      data-slot="field-set"
      className={cn(
        "flex flex-col gap-4 has-[>[data-slot=radio-group]]:gap-3",
        className
      )}
      {...props}
    />
  );
}

/** The caption of a {@link FieldSet}. */
export function FieldLegend({
  className,
  ...props
}: ComponentProps<"legend">): React.JSX.Element {
  return (
    <legend
      data-slot="field-legend"
      className={cn("mb-1.5 text-sm font-medium", className)}
      {...props}
    />
  );
}

/** Stacks fields with the form spacing. */
export function FieldGroup({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="field-group"
      className={cn("flex w-full flex-col gap-5", className)}
      {...props}
    />
  );
}

/** Props of {@link Field}. */
export type FieldProps = ComponentProps<"div"> & {
  /** Shows the error colors on the label and description. */
  readonly invalid?: boolean;
  readonly orientation?: "vertical" | "horizontal";
};

/** One form field: label, control, description and error (origin-ui). */
export function Field({
  className,
  invalid = false,
  orientation = "vertical",
  ...props
}: FieldProps): React.JSX.Element {
  return (
    <div
      role="group"
      data-slot="field"
      data-invalid={invalid}
      data-orientation={orientation}
      className={cn(
        "group/field flex w-full gap-2",
        orientation === "vertical"
          ? "flex-col *:w-full"
          : "flex-row items-center",
        className
      )}
      {...props}
    />
  );
}

/** The label of a {@link Field}. */
export function FieldLabel({
  className,
  ...props
}: LabelProps): React.JSX.Element {
  return (
    <Label
      data-slot="field-label"
      className={cn(
        "flex w-fit gap-2 leading-snug group-data-[disabled=true]/field:opacity-50",
        className
      )}
      {...props}
    />
  );
}

/** Help text under a field's control; give it an id for `aria-describedby`. */
export function FieldDescription({
  className,
  ...props
}: ComponentProps<"p">): React.JSX.Element {
  return (
    <p
      data-slot="field-description"
      className={cn(
        "text-left text-sm leading-normal font-normal text-muted-foreground",
        className
      )}
      {...props}
    />
  );
}

/**
 * A field's error message, already translated, in the text color with a
 * red icon (owner decision, Phase 10: red text fails WCAG AA contrast on
 * light backgrounds). Renders nothing without one. The field's control
 * points at it with `aria-describedby`, and
 * `role="alert"` announces it when it appears (WCAG 2.2, MASTERPLAN 4.13).
 */
export function FieldError({
  className,
  children,
  ...props
}: ComponentProps<"div">): React.JSX.Element | null {
  if (children === undefined || children === null || children === "") {
    return null;
  }
  return (
    <div
      role="alert"
      data-slot="field-error"
      className={cn(
        "flex items-start gap-1.5 text-sm font-normal text-foreground",
        className
      )}
      {...props}
    >
      <CircleAlertIcon
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-destructive"
      />
      <span>{children}</span>
    </div>
  );
}
