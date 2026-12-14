import { useId } from "react";

import {
  Field,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field.tsx";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group.tsx";

/** One option of a {@link ChoiceStep}. */
export interface IChoice {
  readonly value: string;
  readonly label: string;
  /** The option's own language, for language names (endonyms). */
  readonly lang?: string;
}

/** Props of {@link ChoiceStep}. */
export interface IChoiceStepProps {
  readonly legend: string;
  readonly choices: readonly IChoice[];
  readonly value: string | undefined;
  readonly onChange: (value: string) => void;
}

/**
 * A wizard step with one radio group, such as the language or the theme.
 * The choice applies at once, so the next steps are already translated and
 * themed (MASTERPLAN 2.4).
 */
export function ChoiceStep({
  legend,
  choices,
  value,
  onChange,
}: IChoiceStepProps): React.JSX.Element {
  const id = useId();
  return (
    <FieldSet>
      <FieldLegend>{legend}</FieldLegend>
      <RadioGroup
        aria-label={legend}
        value={value}
        onValueChange={(next) => {
          onChange(String(next));
        }}
      >
        {choices.map((choice) => (
          <Field
            key={choice.value}
            orientation="horizontal"
          >
            <RadioGroupItem
              id={`${id}-${choice.value}`}
              value={choice.value}
            />
            <FieldLabel
              htmlFor={`${id}-${choice.value}`}
              lang={choice.lang}
            >
              {choice.label}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
