import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";

import { Field, FieldDescription, FieldLabel } from "@/components/ui/field.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  onSelectValue,
} from "@/components/ui/select.tsx";
import { CURRENCIES } from "@shared/currencies.ts";

/** Props of {@link CurrencyField}. */
export interface ICurrencyFieldProps {
  readonly value: string;
  readonly onChange: (currency: string) => void;
  readonly label: string;
  readonly description: string;
  readonly disabled?: boolean;
}

/** "USD — US Dollar", in the UI language; the code alone if unnamed. */
export function currencyLabel(code: string, language: string): string {
  const name = new Intl.DisplayNames([language], { type: "currency" }).of(code);
  return name === undefined || name === code ? code : `${code} — ${name}`;
}

/**
 * The app-wide currency (D12), common currencies first, for the setup
 * wizard and Settings. Amounts are stored in its minor unit, so it can
 * change later only while there are no expenses (MASTERPLAN 2.4).
 */
export function CurrencyField({
  value,
  onChange,
  label,
  description,
  disabled = false,
}: ICurrencyFieldProps): React.JSX.Element {
  const { i18n } = useTranslation();
  const id = useId();
  const items = useMemo(
    () =>
      CURRENCIES.map((code) => ({
        value: code,
        label: currencyLabel(code, i18n.language),
      })),
    [i18n.language]
  );
  return (
    <Field>
      <FieldLabel
        id={`${id}-label`}
        htmlFor={`${id}-trigger`}
      >
        {label}
      </FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={onSelectValue(onChange)}
        disabled={disabled}
      >
        <SelectTrigger
          id={`${id}-trigger`}
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-description`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem
              key={item.value}
              value={item.value}
            >
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldDescription id={`${id}-description`}>
        {description}
      </FieldDescription>
    </Field>
  );
}
