import { useId } from "react";
import { useTranslation } from "react-i18next";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { validationKey } from "@/lib/errors.ts";

import type { UseFormRegisterReturn } from "react-hook-form";

/** Props of {@link TextareaField}. */
export interface ITextareaFieldProps {
  readonly label: string;
  /** `form.register(name)` from React Hook Form. */
  readonly registration: UseFormRegisterReturn;
  /** The field's error message key, from `formState.errors`. */
  readonly error?: string | undefined;
  /** Every description field explains its limit. */
  readonly description: string;
}

/**
 * A labelled multi-line input for React Hook Form, like `TextField`: the
 * description and the translated error are tied to it with
 * `aria-describedby` (MASTERPLAN 4.13).
 */
export function TextareaField({
  label,
  registration,
  error,
  description,
}: ITextareaFieldProps): React.JSX.Element {
  const { t } = useTranslation();
  const id = useId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const describedBy =
    error === undefined ? descriptionId : `${descriptionId} ${errorId}`;
  return (
    <Field invalid={error !== undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy}
        {...registration}
      />
      <FieldDescription id={descriptionId}>{description}</FieldDescription>
      <FieldError id={errorId}>
        {error === undefined ? null : t(validationKey(error))}
      </FieldError>
    </Field>
  );
}
