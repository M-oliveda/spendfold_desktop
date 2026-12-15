import { CalendarIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button.tsx";
import { Calendar } from "@/components/ui/calendar.tsx";
import { Field, FieldError, FieldLabel } from "@/components/ui/field.tsx";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover.tsx";
import { useRegional } from "@/hooks/use-regional.ts";
import { DAY_PICKER_LOCALES } from "@/lib/day-picker-locale.ts";
import { validationKey } from "@/lib/errors.ts";
import { cn } from "@/lib/utils.ts";
import {
  formatIsoDate,
  fromIsoDate,
  toLocalIsoDate,
  weekStart,
} from "@shared/dates.ts";

/** Props of {@link DateField}. */
export interface IDateFieldProps {
  readonly label: string;
  /** ISO `YYYY-MM-DD`, or `""` when no date is chosen. */
  readonly value: string;
  readonly onChange: (iso: string) => void;
  /** The field's error message key. */
  readonly error?: string | undefined;
  readonly className?: string;
}

/**
 * A date (D13): a button showing the date in the OS regional format that
 * opens a calendar. The calendar's weeks start on the regional first day,
 * and its names are in the UI language (MASTERPLAN 4.7). Opening it moves
 * focus into the calendar (Base UI's popover); arrow keys move between
 * days, Enter picks one, Escape closes it.
 */
export function DateField({
  label,
  value,
  onChange,
  error,
  className,
}: IDateFieldProps): React.JSX.Element {
  const { t } = useTranslation();
  const { locale, language } = useRegional();
  const [open, setOpen] = useState(false);
  const id = useId();
  const errorId = `${id}-error`;
  const selected = value === "" ? undefined : fromIsoDate(value);
  const shown =
    value === "" ? t("app:date.choose") : formatIsoDate(value, locale);
  return (
    <Field
      invalid={error !== undefined}
      className={className}
    >
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Popover
        open={open}
        onOpenChange={setOpen}
      >
        <PopoverTrigger
          render={
            <Button
              id={id}
              variant="outline"
              className="w-full justify-start font-normal"
              aria-label={`${label}, ${shown}`}
              aria-invalid={error !== undefined}
              aria-describedby={error === undefined ? undefined : errorId}
            />
          }
        >
          <CalendarIcon
            aria-hidden="true"
            className="text-muted-foreground"
          />
          <span className={cn(value === "" && "text-muted-foreground")}>
            {shown}
          </span>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-auto p-0"
        >
          <Calendar
            mode="single"
            required
            language={language}
            locale={DAY_PICKER_LOCALES[language]}
            weekStartsOn={weekStart(locale)}
            selected={selected}
            {...(selected === undefined ? {} : { defaultMonth: selected })}
            onSelect={(date: Date) => {
              onChange(toLocalIsoDate(date));
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      <FieldError id={errorId}>
        {error === undefined ? null : t(validationKey(error))}
      </FieldError>
    </Field>
  );
}
