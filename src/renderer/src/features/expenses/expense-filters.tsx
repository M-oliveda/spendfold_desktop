import { FilterXIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { PeriodField } from "@/components/data/period-field.tsx";
import { SearchField } from "@/components/data/search-field.tsx";
import { ChoiceSelect } from "@/components/form/choice-select.tsx";
import { MoneyField } from "@/components/form/money-field.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  ALL_FAMILIES,
  FamilySelect,
} from "@/features/classes/family-select.tsx";
import { useRegional } from "@/hooks/use-regional.ts";
import { formatAmount, toMinor } from "@shared/money.ts";
import { ATTACHMENT_FILTERS } from "@shared/schemas/expense.ts";

import { ClassCombobox, NO_CLASS } from "./class-combobox.tsx";
import { resolvePeriod } from "./zod.ts";

import type { ExpenseUrlQuery } from "./zod.ts";
import type { IListParams } from "@/hooks/use-list-params.ts";
import type { ClassOption } from "@shared/schemas/class.ts";
import type { FamilyOption } from "@shared/schemas/family.ts";

/**
 * A bound of the amount filter: typed like any amount, applied when the
 * field is left. Empty clears the bound; text that is not an amount, or a
 * bound past the other one, shows an error and keeps the filter as it was.
 */
function AmountFilter({
  label,
  value,
  onApply,
  allows,
  currency,
}: {
  readonly label: string;
  readonly value: number | undefined;
  readonly onApply: (minor: number | undefined) => void;
  /** Whether `minor` keeps the range in order with the other bound. */
  readonly allows: (minor: number) => boolean;
  readonly currency: string;
}): React.JSX.Element {
  const { locale } = useRegional();
  const shown =
    value === undefined ? "" : formatAmount(value, currency, locale);
  const [text, setText] = useState(shown);
  const [synced, setSynced] = useState(shown);
  const [error, setError] = useState<string | undefined>();
  // The address changed (Back, Forward, "Clear filters"): show its value.
  if (synced !== shown) {
    setSynced(shown);
    setText(shown);
    setError(undefined);
  }
  return (
    <MoneyField
      label={label}
      value={text}
      onChange={setText}
      currency={currency}
      locale={locale}
      error={error}
      className="w-full"
      onBlur={() => {
        const minor = toMinor(text, currency, locale);
        if (text.trim() === "") {
          setError(undefined);
          onApply(undefined);
        } else if (minor === undefined) {
          setError("amountInvalid");
        } else if (!allows(minor)) {
          setError("rangeReversed");
        } else {
          setError(undefined);
          onApply(minor);
        }
      }}
    />
  );
}

/** Props of {@link ExpenseFilters}. */
export interface IExpenseFiltersProps extends Pick<
  IListParams<ExpenseUrlQuery>,
  "query" | "update"
> {
  readonly families: readonly FamilyOption[];
  readonly classes: readonly ClassOption[];
  readonly currency: string;
  /** ISO `YYYY-MM-DD`: the user's today, for the presets. */
  readonly today: string;
}

/**
 * The Expenses filters (MASTERPLAN 4.6, D29): the period (a preset or a
 * custom range), family, class, amount range, attachments, and text in the
 * receipt number or notes. Every filter lives in the address, so Back and
 * Forward restore it. The fields share one grid whose columns follow the
 * room it has, not the window's width.
 */
export function ExpenseFilters({
  query,
  update,
  families,
  classes,
  currency,
  today,
}: IExpenseFiltersProps): React.JSX.Element {
  const { t } = useTranslation();
  const range = resolvePeriod(query, today);
  const shownClasses =
    query.familyId === undefined
      ? classes
      : classes.filter((option) => option.familyId === query.familyId);
  const filtered =
    query.familyId !== undefined ||
    query.classId !== undefined ||
    query.amountMin !== undefined ||
    query.amountMax !== undefined ||
    query.attachments !== "any" ||
    query.search !== undefined;

  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-end gap-3 @md:grid-cols-2 @xl:grid-cols-3 @4xl:grid-cols-4">
        <PeriodField
          query={query}
          range={range}
          onChange={update}
        />
        <SearchField
          label={t("app:expenses.filters.search")}
          value={query.search ?? ""}
          className="max-w-none"
          onSearch={(search) => {
            update({ search });
          }}
        />
        <div className="w-full">
          <FamilySelect
            label={t("app:expenses.fields.family")}
            families={families}
            value={query.familyId ?? ALL_FAMILIES}
            allowAll
            onChange={(familyId) => {
              const kept = classes.find(
                (option) => option.id === query.classId
              );
              update({
                familyId: familyId === ALL_FAMILIES ? undefined : familyId,
                // A class of another family would match nothing.
                classId:
                  familyId === ALL_FAMILIES || kept?.familyId === familyId
                    ? query.classId
                    : undefined,
              });
            }}
          />
        </div>
        <div className="w-full">
          <ClassCombobox
            label={t("app:expenses.fields.class")}
            options={shownClasses}
            value={query.classId ?? NO_CLASS}
            clearable
            placeholder={t("app:expenses.filters.allClasses")}
            onChange={(classId) => {
              update({ classId: classId === NO_CLASS ? undefined : classId });
            }}
          />
        </div>
        <AmountFilter
          label={t("app:expenses.filters.amountMin")}
          value={query.amountMin}
          allows={(min) =>
            query.amountMax === undefined || min <= query.amountMax
          }
          currency={currency}
          onApply={(amountMin) => {
            update({ amountMin });
          }}
        />
        <AmountFilter
          label={t("app:expenses.filters.amountMax")}
          value={query.amountMax}
          allows={(max) =>
            query.amountMin === undefined || max >= query.amountMin
          }
          currency={currency}
          onApply={(amountMax) => {
            update({ amountMax });
          }}
        />
        <div className="w-full">
          <ChoiceSelect
            label={t("app:expenses.fields.attachments")}
            items={ATTACHMENT_FILTERS.map((choice) => ({
              value: choice,
              label: t(`app:expenses.filters.attachments.${choice}`),
            }))}
            value={query.attachments}
            onChange={(attachments) => {
              update({ attachments });
            }}
          />
        </div>
        {filtered ? (
          <Button
            variant="ghost"
            className="justify-self-start"
            onClick={() => {
              update({
                familyId: undefined,
                classId: undefined,
                amountMin: undefined,
                amountMax: undefined,
                attachments: undefined,
                search: undefined,
              });
            }}
          >
            <FilterXIcon aria-hidden="true" />
            {t("app:expenses.filters.clear")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
