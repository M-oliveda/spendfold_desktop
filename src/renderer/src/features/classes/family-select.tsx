import { useId } from "react";
import { useTranslation } from "react-i18next";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  onSelectValue,
} from "@/components/ui/select.tsx";

import type { FamilyOption } from "@shared/schemas/family.ts";

/** The value of "every family" in the filter. */
export const ALL_FAMILIES = 0;

/** Props of {@link FamilySelect}. */
export interface IFamilySelectProps {
  readonly label: string;
  readonly families: readonly FamilyOption[];
  /** A family id, or {@link ALL_FAMILIES}. */
  readonly value: number;
  readonly onChange: (familyId: number) => void;
  /** Adds an "All families" choice (the list filter). */
  readonly allowAll?: boolean;
  readonly description?: string | undefined;
  /** The error message key, shown under the select. */
  readonly error?: string | undefined;
}

/** Picks a family: in the class form, or to filter the Classes list. */
export function FamilySelect({
  label,
  families,
  value,
  onChange,
  allowAll = false,
  description,
  error,
}: IFamilySelectProps): React.JSX.Element {
  const { t } = useTranslation();
  const id = useId();
  const items = [
    ...(allowAll
      ? [{ value: ALL_FAMILIES, label: t("app:classes.allFamilies") }]
      : []),
    ...families.map((family) => ({ value: family.id, label: family.name })),
  ];
  const errorId = `${id}-error`;
  return (
    <Field invalid={error !== undefined}>
      <FieldLabel
        id={`${id}-label`}
        htmlFor={`${id}-trigger`}
      >
        {label}
      </FieldLabel>
      <Select
        items={items}
        value={value === ALL_FAMILIES && !allowAll ? null : value}
        onValueChange={onSelectValue(onChange)}
      >
        <SelectTrigger
          id={`${id}-trigger`}
          aria-labelledby={`${id}-label`}
          aria-invalid={error !== undefined}
          aria-describedby={error === undefined ? undefined : errorId}
        >
          <SelectValue placeholder={t("app:classes.chooseFamily")} />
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
      {description === undefined ? null : (
        <FieldDescription>{description}</FieldDescription>
      )}
      <FieldError id={errorId}>
        {error === undefined ? null : t("app:validation.chooseFamily")}
      </FieldError>
    </Field>
  );
}
