import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2Icon } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { DateField } from "@/components/form/date-field.tsx";
import { MoneyField } from "@/components/form/money-field.tsx";
import { TextField } from "@/components/form/text-field.tsx";
import { TextareaField } from "@/components/form/textarea-field.tsx";
import { UnsavedChangesGuard } from "@/components/layout/unsaved-changes-guard.tsx";
import { Button } from "@/components/ui/button.tsx";
import { FieldGroup } from "@/components/ui/field.tsx";
import { SheetClose, SheetFooter } from "@/components/ui/sheet.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { FormError } from "@/features/auth/form-error.tsx";
import { useRegional } from "@/hooks/use-regional.ts";
import { toLocalIsoDate } from "@shared/dates.ts";
import { formatAmount } from "@shared/money.ts";

import { AttachmentsPanel } from "./attachments-panel.tsx";
import { ClassCombobox, NO_CLASS } from "./class-combobox.tsx";
import { useCreateExpense, useUpdateExpense } from "./hooks.ts";
import { expenseFormSchema } from "./zod.ts";

import type { IPendingFile } from "./attachment-files.ts";
import type { PreviewTarget } from "./attachment-preview-dialog.tsx";
import type { IExpenseFormOutput, IExpenseFormValues } from "./zod.ts";
import type { ClassOption } from "@shared/schemas/class.ts";
import type { ExpenseDetail } from "@shared/schemas/expense.ts";

/** Props of {@link ExpenseForm}. */
export interface IExpenseFormProps {
  /** The expense to edit; a new one without it. */
  readonly expense?: ExpenseDetail | undefined;
  readonly classes: readonly ClassOption[];
  /** ISO 4217 code of the app-wide currency. */
  readonly currency: string;
  /** The class a new expense starts with (the list's filter), if any. */
  readonly defaultClassId?: number | undefined;
  readonly onPreview: (target: PreviewTarget) => void;
  readonly onDelete?: (() => void) | undefined;
  readonly onDone: () => void;
}

/**
 * Creates or edits an expense in the side sheet (MASTERPLAN 4.6): date,
 * class, amount in the app-wide currency, receipt number, notes and
 * attachments, saved together in one call (one transaction in main).
 * Leaving the screen with unsaved changes asks first.
 */
export function ExpenseForm({
  expense,
  classes,
  currency,
  defaultClassId,
  onPreview,
  onDelete,
  onDone,
}: IExpenseFormProps): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const create = useCreateExpense();
  const update = useUpdateExpense();
  const save = expense === undefined ? create : update;
  const mode = expense === undefined ? "create" : "edit";
  const schema = useMemo(
    () => expenseFormSchema(currency, locale),
    [currency, locale]
  );
  const form = useForm<IExpenseFormValues, unknown, IExpenseFormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      classId: expense?.classId ?? defaultClassId ?? NO_CLASS,
      spentOn: expense?.spentOn ?? toLocalIsoDate(new Date()),
      amount:
        expense === undefined
          ? ""
          : formatAmount(expense.amountMinor, currency, locale),
      receiptNumber: expense?.receiptNumber ?? "",
      notes: expense?.notes ?? "",
    },
  });
  const [pending, setPending] = useState<readonly IPendingFile[]>([]);
  const [removedIds, setRemovedIds] = useState<ReadonlySet<number>>(
    () => new Set()
  );
  const { errors, isDirty } = form.formState;
  const changed = isDirty || pending.length > 0 || removedIds.size > 0;

  function submit(values: IExpenseFormOutput): void {
    const done = (): void => {
      showToast({ type: "success", title: t(`app:expenses.${mode}.done`) });
      onDone();
    };
    const files = pending.map(({ fileName, content }) => ({
      fileName,
      content,
    }));
    if (expense === undefined) {
      create.mutate({ ...values, attachments: files }, { onSuccess: done });
    } else {
      update.mutate(
        {
          id: expense.id,
          ...values,
          addAttachments: files,
          removeAttachmentIds: [...removedIds],
        },
        { onSuccess: done }
      );
    }
  }

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        void form.handleSubmit(submit)(event);
      }}
    >
      <UnsavedChangesGuard when={changed && !save.isSuccess} />
      <FieldGroup className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <Controller
          control={form.control}
          name="spentOn"
          render={({ field }) => (
            <DateField
              label={t("app:expenses.fields.date")}
              value={field.value}
              onChange={field.onChange}
              error={errors.spentOn?.message}
            />
          )}
        />
        <Controller
          control={form.control}
          name="classId"
          render={({ field }) => (
            <ClassCombobox
              label={t("app:expenses.fields.class")}
              options={classes}
              value={field.value}
              onChange={field.onChange}
              placeholder={t("app:expenses.classPicker.placeholder")}
              error={errors.classId?.message}
            />
          )}
        />
        <Controller
          control={form.control}
          name="amount"
          render={({ field }) => (
            <MoneyField
              label={t("app:expenses.fields.amount")}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              currency={currency}
              locale={locale}
              description={t("app:expenses.amountHint", {
                example: formatAmount(123_456, currency, locale),
              })}
              error={errors.amount?.message}
            />
          )}
        />
        <TextField
          label={t("app:expenses.fields.receiptNumber")}
          description={t("app:expenses.receiptNumberHint")}
          registration={form.register("receiptNumber")}
          error={errors.receiptNumber?.message}
        />
        <TextareaField
          label={t("app:expenses.fields.notes")}
          description={t("app:expenses.notesHint")}
          registration={form.register("notes")}
          error={errors.notes?.message}
        />
        <AttachmentsPanel
          saved={expense?.attachments ?? []}
          onPreview={onPreview}
          editing={{
            removedIds,
            onToggleRemove: (id) => {
              setRemovedIds((current) => {
                const next = new Set(current);
                if (!next.delete(id)) {
                  next.add(id);
                }
                return next;
              });
            },
            pending,
            onAdd: (files) => {
              setPending((current) => [...current, ...files]);
            },
            onRemovePending: (key) => {
              setPending((current) =>
                current.filter((file) => file.key !== key)
              );
            },
          }}
        />
        <FormError error={save.error} />
      </FieldGroup>
      <SheetFooter className="flex-row justify-end border-t">
        {onDelete === undefined ? null : (
          <Button
            variant="destructive"
            className="mr-auto"
            onClick={onDelete}
          >
            <Trash2Icon aria-hidden="true" />
            {t("app:expenses.delete.action")}
          </Button>
        )}
        <SheetClose render={<Button variant="outline" />}>
          {t("app:dialog.cancel")}
        </SheetClose>
        <Button
          type="submit"
          disabled={save.isPending}
        >
          <Spinner visible={save.isPending} />
          {t(`app:expenses.${mode}.submit`)}
        </Button>
      </SheetFooter>
    </form>
  );
}
