import { useId } from "react";
import { useTranslation } from "react-i18next";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field.tsx";
import { Input } from "@/components/ui/input.tsx";
import { validationKey } from "@/lib/errors.ts";

import type { UseFormRegisterReturn } from "react-hook-form";

/** Props of {@link TextField}. */
export interface ITextFieldProps {
  readonly label: string;
  /** `form.register(name)` from React Hook Form. */
  readonly registration: UseFormRegisterReturn;
  /** The field's error message key, from `formState.errors`. */
  readonly error?: string | undefined;
  readonly description?: string;
  readonly type?: "text" | "password";
  readonly autoComplete?: string;
  readonly className?: string;
}

/**
 * A labelled text input for React Hook Form (MASTERPLAN 4.13): the label
 * names the input, the description and the translated error are tied to it
 * with `aria-describedby`, and `aria-invalid` marks a failed check.
 */
export function TextField({
  label,
  registration,
  error,
  description,
  type = "text",
  autoComplete = "off",
  className,
}: ITextFieldProps): React.JSX.Element {
  const { t } = useTranslation();
  const id = useId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const describedBy = [
    description === undefined ? undefined : descriptionId,
    error === undefined ? undefined : errorId,
  ]
    .filter((part) => part !== undefined)
    .join(" ");
  return (
    <Field
      invalid={error !== undefined}
      className={className}
    >
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type={type}
        autoComplete={autoComplete}
        spellCheck={false}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy === "" ? undefined : describedBy}
        {...registration}
      />
      {description === undefined ? null : (
        <FieldDescription id={descriptionId}>{description}</FieldDescription>
      )}
      <FieldError id={errorId}>
        {error === undefined ? null : t(validationKey(error))}
      </FieldError>
    </Field>
  );
}
