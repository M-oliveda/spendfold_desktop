import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";

import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
} from "@/components/ui/combobox.tsx";
import { Field, FieldError, FieldLabel } from "@/components/ui/field.tsx";
import { validationKey } from "@/lib/errors.ts";

import type { ClassOption } from "@shared/schemas/class.ts";

/** One class as the picker shows it. */
interface IClassItem {
  readonly value: number;
  readonly label: string;
}

/** The classes of one family. */
interface IClassGroup {
  readonly value: string;
  readonly items: readonly IClassItem[];
}

/** No class chosen. */
export const NO_CLASS = 0;

/** Props of {@link ClassCombobox}. */
export interface IClassComboboxProps {
  readonly label: string;
  /** Every class, by family name then class name (`classes:options`). */
  readonly options: readonly ClassOption[];
  /** A class id, or {@link NO_CLASS}. */
  readonly value: number;
  readonly onChange: (classId: number) => void;
  /** Adds a clear button (the list filter: "all classes"). */
  readonly clearable?: boolean;
  readonly placeholder: string;
  /** The field's error message key. */
  readonly error?: string | undefined;
  readonly disabled?: boolean;
}

/** Groups `options` by family, keeping their order. */
export function groupByFamily(options: readonly ClassOption[]): IClassGroup[] {
  const groups = new Map<number, { value: string; items: IClassItem[] }>();
  for (const option of options) {
    const group = groups.get(option.familyId) ?? {
      value: option.familyName,
      items: [],
    };
    group.items.push({ value: option.id, label: option.name });
    groups.set(option.familyId, group);
  }
  return [...groups.values()];
}

/**
 * Picks a class (MASTERPLAN 4.6), grouped under its family and searchable
 * by typing (owner decision, Phase 7: Base UI's Combobox). The family of
 * an expense comes from its class (MASTERPLAN 4.3).
 */
export function ClassCombobox({
  label,
  options,
  value,
  onChange,
  clearable = false,
  placeholder,
  error,
  disabled = false,
}: IClassComboboxProps): React.JSX.Element {
  const { t } = useTranslation();
  const id = useId();
  const groups = useMemo(() => groupByFamily(options), [options]);
  const selected =
    groups
      .flatMap((group) => group.items)
      .find((item) => item.value === value) ?? null;
  const errorId = `${id}-error`;
  return (
    <Field invalid={error !== undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox
        items={groups}
        value={selected}
        isItemEqualToValue={(item: IClassItem, current: IClassItem) =>
          item.value === current.value
        }
        onValueChange={(item: IClassItem | null) => {
          onChange(item?.value ?? NO_CLASS);
        }}
        disabled={disabled}
      >
        <ComboboxInput
          id={id}
          placeholder={placeholder}
          triggerLabel={t("app:expenses.classPicker.open")}
          clearLabel={
            clearable ? t("app:expenses.classPicker.clear") : undefined
          }
          aria-invalid={error !== undefined}
          aria-describedby={error === undefined ? undefined : errorId}
        />
        <ComboboxContent>
          <ComboboxEmpty>{t("app:expenses.classPicker.noMatch")}</ComboboxEmpty>
          <ComboboxList>
            {(group: IClassGroup) => (
              <ComboboxGroup
                key={group.value}
                items={[...group.items]}
              >
                <ComboboxLabel>{group.value}</ComboboxLabel>
                <ComboboxCollection>
                  {(item: IClassItem) => (
                    <ComboboxItem
                      key={item.value}
                      value={item}
                    >
                      {item.label}
                    </ComboboxItem>
                  )}
                </ComboboxCollection>
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldError id={errorId}>
        {error === undefined ? null : t(validationKey(error))}
      </FieldError>
    </Field>
  );
}
