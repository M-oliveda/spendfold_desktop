import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { TextField } from "@/components/form/text-field.tsx";
import { TextareaField } from "@/components/form/textarea-field.tsx";
import { UnsavedChangesGuard } from "@/components/layout/unsaved-changes-guard.tsx";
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
import { FieldGroup } from "@/components/ui/field.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { FormError } from "@/features/auth/form-error.tsx";
import {
  CatalogFormDialog,
  CatalogFormFooter,
} from "@/features/families/family-dialogs.tsx";

import { FamilySelect } from "./family-select.tsx";
import { useCreateClass, useDeleteClass, useUpdateClass } from "./hooks.ts";
import { classFormSchema } from "./zod.ts";

import type { ClassFormOutput, ClassFormValues } from "./zod.ts";
import type { ICatalogDialogProps } from "@/features/families/family-dialogs.tsx";
import type { ClassRow } from "@shared/schemas/class.ts";
import type { FamilyOption } from "@shared/schemas/family.ts";

/**
 * Creates a class, or edits `klass` when given. A different family moves
 * the class and its expenses (owner decision, Phase 6), which the form
 * says. Leaving the screen with unsaved changes asks first.
 */
export function ClassDialog({
  klass,
  families,
  defaultFamilyId,
  onClose,
}: ICatalogDialogProps & {
  readonly klass?: ClassRow;
  readonly families: readonly FamilyOption[];
  /** The family a new class starts in (the list's filter), if any. */
  readonly defaultFamilyId?: number | undefined;
}): React.JSX.Element {
  const { t } = useTranslation();
  const create = useCreateClass();
  const update = useUpdateClass();
  const save = klass === undefined ? create : update;
  const form = useForm<ClassFormValues, unknown, ClassFormOutput>({
    resolver: zodResolver(classFormSchema),
    defaultValues: {
      familyId: klass?.familyId ?? defaultFamilyId ?? 0,
      name: klass?.name ?? "",
      description: klass?.description ?? "",
    },
  });
  const { errors, isDirty } = form.formState;
  const mode = klass === undefined ? "create" : "edit";

  return (
    <CatalogFormDialog
      title={
        klass === undefined
          ? t("app:classes.create.title")
          : t("app:classes.edit.title", { name: klass.name })
      }
      description={t(`app:classes.${mode}.description`)}
      onClose={onClose}
    >
      <UnsavedChangesGuard when={isDirty && !save.isSuccess} />
      <form
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit((values) => {
            const done = (): void => {
              showToast({
                type: "success",
                title: t(`app:classes.${mode}.done`, { name: values.name }),
              });
              onClose();
            };
            if (klass === undefined) {
              create.mutate(values, { onSuccess: done });
            } else {
              update.mutate({ id: klass.id, ...values }, { onSuccess: done });
            }
          })(event);
        }}
      >
        <FieldGroup className="mb-5">
          <Controller
            control={form.control}
            name="familyId"
            render={({ field }) => (
              <FamilySelect
                label={t("app:catalog.family")}
                families={families}
                value={field.value}
                onChange={field.onChange}
                description={
                  klass === undefined ? undefined : t("app:classes.moveHint")
                }
                error={errors.familyId?.message}
              />
            )}
          />
          <TextField
            label={t("app:catalog.name")}
            registration={form.register("name")}
            error={errors.name?.message}
          />
          <TextareaField
            label={t("app:catalog.description")}
            description={t("app:catalog.descriptionHint")}
            registration={form.register("description")}
            error={errors.description?.message}
          />
          <FormError error={save.error} />
        </FieldGroup>
        <CatalogFormFooter
          pending={save.isPending}
          submit={t(`app:classes.${mode}.submit`)}
        />
      </form>
    </CatalogFormDialog>
  );
}

/**
 * Confirms deleting a class (a destructive action, MASTERPLAN 4.6). One
 * that still has expenses cannot be deleted (D10): the dialog says why.
 */
export function DeleteClassDialog({
  klass,
  onClose,
}: ICatalogDialogProps & { readonly klass: ClassRow }): React.JSX.Element {
  const { t } = useTranslation();
  const remove = useDeleteClass();
  const inUse = klass.expenseCount > 0;
  return (
    <AlertDialog
      open
      // Open while mounted: any change is a request to close.
      onOpenChange={onClose}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(
              inUse
                ? "app:classes.delete.blockedTitle"
                : "app:classes.delete.title",
              { name: klass.name }
            )}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {inUse
              ? t("app:classes.delete.blocked", { count: klass.expenseCount })
              : t("app:classes.delete.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FormError error={remove.error} />
        <AlertDialogFooter>
          <AlertDialogCancel>
            {t(inUse ? "app:dialog.close" : "app:dialog.cancel")}
          </AlertDialogCancel>
          {inUse ? null : (
            <AlertDialogAction
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => {
                remove.mutate(
                  { id: klass.id },
                  {
                    onSuccess: () => {
                      showToast({
                        type: "success",
                        title: t("app:classes.delete.done", {
                          name: klass.name,
                        }),
                      });
                      onClose();
                    },
                  }
                );
              }}
            >
              <Spinner visible={remove.isPending} />
              {t("app:classes.delete.submit")}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
