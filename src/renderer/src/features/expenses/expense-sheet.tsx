import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { FormError } from "@/features/auth/form-error.tsx";
import { useRegional } from "@/hooks/use-regional.ts";
import { formatIsoDate } from "@shared/dates.ts";
import { formatMoney } from "@shared/money.ts";

import { AttachmentPreviewDialog } from "./attachment-preview-dialog.tsx";
import { AttachmentsPanel } from "./attachments-panel.tsx";
import { ExpenseForm } from "./expense-form.tsx";
import { useClassOptions, useDeleteExpense, useExpense } from "./hooks.ts";

import type { PreviewTarget } from "./attachment-preview-dialog.tsx";
import type { ExpenseDetail } from "@shared/schemas/expense.ts";

/** What the sheet shows: a new expense, or an existing one. */
export type SheetMode =
  | { readonly kind: "create" }
  | { readonly kind: "edit" | "view"; readonly id: number };

/** Props of {@link ExpenseSheet}. */
export interface IExpenseSheetProps {
  readonly mode: SheetMode;
  /** ISO 4217 code of the app-wide currency. */
  readonly currency: string;
  /** The class a new expense starts with, if any. */
  readonly defaultClassId?: number | undefined;
  readonly onClose: () => void;
}

/** An expense read-only (viewers): its values and its attachments. */
function ExpenseView({
  expense,
  currency,
  onPreview,
}: {
  readonly expense: ExpenseDetail;
  readonly currency: string;
  readonly onPreview: (target: PreviewTarget) => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const rows: readonly (readonly [string, string])[] = [
    [t("app:expenses.fields.date"), formatIsoDate(expense.spentOn, locale)],
    [t("app:expenses.fields.family"), expense.familyName],
    [t("app:expenses.fields.class"), expense.className],
    [
      t("app:expenses.fields.amount"),
      formatMoney(expense.amountMinor, currency, locale),
    ],
    [t("app:expenses.fields.receiptNumber"), expense.receiptNumber ?? "—"],
    [t("app:expenses.fields.notes"), expense.notes ?? "—"],
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          {rows.map(([term, value]) => (
            <div
              key={term}
              className="contents"
            >
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="whitespace-pre-wrap">{value}</dd>
            </div>
          ))}
        </dl>
        <AttachmentsPanel
          saved={expense.attachments}
          onPreview={onPreview}
        />
      </div>
      <SheetFooter className="flex-row justify-end border-t">
        <SheetClose render={<Button variant="outline" />}>
          {t("app:dialog.close")}
        </SheetClose>
      </SheetFooter>
    </div>
  );
}

/** Confirms deleting an expense and its attachments. */
function DeleteExpenseDialog({
  expense,
  onCancel,
  onDeleted,
}: {
  readonly expense: ExpenseDetail;
  readonly onCancel: () => void;
  readonly onDeleted: () => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  const remove = useDeleteExpense();
  return (
    <AlertDialog
      open
      // Open while mounted: any change is a request to close.
      onOpenChange={onCancel}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("app:expenses.delete.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("app:expenses.delete.description", {
              count: expense.attachmentCount,
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FormError error={remove.error} />
        <AlertDialogFooter>
          <AlertDialogCancel>{t("app:dialog.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => {
              remove.mutate(
                { id: expense.id },
                {
                  onSuccess: () => {
                    showToast({
                      type: "success",
                      title: t("app:expenses.delete.done"),
                    });
                    onDeleted();
                  },
                }
              );
            }}
          >
            <Spinner visible={remove.isPending} />
            {t("app:expenses.delete.submit")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * The expense side sheet (MASTERPLAN 4.6): create and edit for editors and
 * admins, read-only for viewers (owner decision, Phase 7), with the
 * attachment preview and the delete confirmation.
 */
export function ExpenseSheet({
  mode,
  currency,
  defaultClassId,
  onClose,
}: IExpenseSheetProps): React.JSX.Element {
  const { t } = useTranslation();
  const classes = useClassOptions();
  const expense = useExpense(mode.kind === "create" ? undefined : mode.id);
  const [preview, setPreview] = useState<PreviewTarget | undefined>();
  const [deleting, setDeleting] = useState(false);
  const loading =
    classes.data === undefined ||
    (mode.kind !== "create" && expense.data === undefined);
  const error = classes.error ?? expense.error;

  function body(): React.JSX.Element {
    if (error !== null) {
      return (
        <div className="px-4">
          <FormError error={error} />
        </div>
      );
    }
    if (loading) {
      return (
        <p
          role="status"
          className="flex items-center gap-2 px-4 text-sm text-muted-foreground"
        >
          <Spinner />
          {t("app:expenses.loadingOne")}
        </p>
      );
    }
    if (mode.kind === "view" && expense.data !== undefined) {
      return (
        <ExpenseView
          expense={expense.data}
          currency={currency}
          onPreview={setPreview}
        />
      );
    }
    return (
      <ExpenseForm
        expense={expense.data}
        classes={classes.data}
        currency={currency}
        defaultClassId={defaultClassId}
        onPreview={setPreview}
        onDelete={
          mode.kind === "edit"
            ? () => {
                setDeleting(true);
              }
            : undefined
        }
        onDone={onClose}
      />
    );
  }

  return (
    <Sheet
      open
      // Open while mounted: any change is a request to close.
      onOpenChange={onClose}
    >
      <SheetContent
        closeLabel={t("app:dialog.close")}
        className="w-full sm:max-w-lg"
      >
        <SheetHeader>
          <SheetTitle>{t(`app:expenses.${mode.kind}.title`)}</SheetTitle>
          <SheetDescription>
            {t(`app:expenses.${mode.kind}.description`)}
          </SheetDescription>
        </SheetHeader>
        {body()}
      </SheetContent>
      {preview === undefined ? null : (
        <AttachmentPreviewDialog
          target={preview}
          onClose={() => {
            setPreview(undefined);
          }}
        />
      )}
      {deleting && expense.data !== undefined ? (
        <DeleteExpenseDialog
          expense={expense.data}
          onCancel={() => {
            setDeleting(false);
          }}
          onDeleted={onClose}
        />
      ) : null}
    </Sheet>
  );
}
