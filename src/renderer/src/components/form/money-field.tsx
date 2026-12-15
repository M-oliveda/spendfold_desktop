import { useId } from "react";
import { useTranslation } from "react-i18next";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field.tsx";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group.tsx";
import { validationKey } from "@/lib/errors.ts";
import { formatAmount, toMinor } from "@shared/money.ts";

/** Props of {@link MoneyField}. */
export interface IMoneyFieldProps {
  readonly label: string;
  /** The text as typed. */
  readonly value: string;
  readonly onChange: (text: string) => void;
  readonly onBlur?: () => void;
  /** ISO 4217 code of the app-wide currency (D12). */
  readonly currency: string;
  /** The OS regional format the amount is typed in (D13). */
  readonly locale: string;
  /** The field's error message key. */
  readonly error?: string | undefined;
  readonly description?: string | undefined;
  readonly className?: string;
}

/**
 * An amount in the app-wide currency (MASTERPLAN 4.7), typed the way the
 * OS writes numbers (`1.234,56` or `1,234.56`). The currency code sits
 * after the input and is read with it. Leaving the field rewrites a valid
 * amount in the regional format with the currency's decimals; parsing is
 * `toMinor`'s, so the field never rounds.
 */
export function MoneyField({
  label,
  value,
  onChange,
  onBlur,
  currency,
  locale,
  error,
  description,
  className,
}: IMoneyFieldProps): React.JSX.Element {
  const { t } = useTranslation();
  const id = useId();
  const currencyId = `${id}-currency`;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const describedBy = [
    currencyId,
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
      <InputGroup>
        <InputGroupInput
          id={id}
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={value}
          aria-invalid={error !== undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            onChange(event.target.value);
          }}
          onBlur={() => {
            const minor = toMinor(value, currency, locale);
            if (minor !== undefined) {
              onChange(formatAmount(minor, currency, locale));
            }
            onBlur?.();
          }}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupText id={currencyId}>{currency}</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
      {description === undefined ? null : (
        <FieldDescription id={descriptionId}>{description}</FieldDescription>
      )}
      <FieldError id={errorId}>
        {error === undefined ? null : t(validationKey(error))}
      </FieldError>
    </Field>
  );
}
