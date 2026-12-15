import { useId } from "react";

import { Field, FieldLabel } from "@/components/ui/field.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  onSelectValue,
} from "@/components/ui/select.tsx";

/** A choice of a select: its value and translated label. */
export interface IChoice<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

/** Props of {@link ChoiceSelect}. */
export interface IChoiceSelectProps<Value extends string> {
  readonly label: string;
  readonly items: readonly IChoice<Value>[];
  readonly value: Value;
  readonly onChange: (value: Value) => void;
}

/** A labelled select of fixed choices (filters, report options). */
export function ChoiceSelect<Value extends string>({
  label,
  items,
  value,
  onChange,
}: IChoiceSelectProps<Value>): React.JSX.Element {
  const id = useId();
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
      >
        <SelectTrigger
          id={`${id}-trigger`}
          aria-labelledby={`${id}-label`}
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
    </Field>
  );
}
