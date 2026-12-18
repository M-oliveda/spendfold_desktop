import { useTranslation } from "react-i18next";

import { ChoiceSelect } from "@/components/form/choice-select.tsx";
import { DateField } from "@/components/form/date-field.tsx";
import { PERIOD_CHOICES } from "@/lib/period.ts";

import type { IPeriodQuery, PeriodChoice } from "@/lib/period.ts";
import type { IDateRange } from "@shared/dates.ts";

/** A change to the period, for the address (a plain record of values). */
export type PeriodPatch = Readonly<{
  period: PeriodChoice;
  from: string | undefined;
  to: string | undefined;
}>;

/** Props of {@link PeriodField}. */
export interface IPeriodFieldProps {
  readonly query: IPeriodQuery;
  /** The dates the period covers now. */
  readonly range: IDateRange;
  readonly onChange: (patch: PeriodPatch) => void;
}

/**
 * The period of a list or report (D29): a preset, or a custom range with
 * its two dates. A custom range starts from the dates shown, and a start
 * after the end moves the end along (and the reverse). Each field fills
 * its place, so the parent's grid decides the widths.
 */
export function PeriodField({
  query,
  range,
  onChange,
}: IPeriodFieldProps): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <>
      <div className="w-full">
        <ChoiceSelect
          label={t("app:expenses.period.label")}
          items={PERIOD_CHOICES.map((choice) => ({
            value: choice,
            label: t(`app:expenses.period.${choice}`),
          }))}
          value={query.period}
          onChange={(period) => {
            onChange(
              period === "custom"
                ? { period, ...range }
                : { period, from: undefined, to: undefined }
            );
          }}
        />
      </div>
      {query.period === "custom" ? (
        <>
          <DateField
            label={t("app:expenses.period.from")}
            value={range.from}
            className="w-full"
            onChange={(from) => {
              onChange({
                period: "custom",
                from,
                to: from > range.to ? from : range.to,
              });
            }}
          />
          <DateField
            label={t("app:expenses.period.to")}
            value={range.to}
            className="w-full"
            onChange={(to) => {
              onChange({
                period: "custom",
                to,
                from: to < range.from ? to : range.from,
              });
            }}
          />
        </>
      ) : null}
    </>
  );
}
