import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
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
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { FieldGroup } from "@/components/ui/field.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { FormError } from "@/features/auth/form-error.tsx";

import { useCreateFamily, useDeleteFamily, useUpdateFamily } from "./hooks.ts";
import { familyFormSchema } from "./zod.ts";

import type { FamilyFormOutput, FamilyFormValues } from "./zod.ts";
import type { FamilyRow } from "@shared/schemas/family.ts";
import type { ReactNode } from "react";

/** Props every dialog of the catalog screens takes. */
export interface ICatalogDialogProps {
  readonly onClose: () => void;
}

/** A form dialog of the catalog screens: title, description, body. */
export function CatalogFormDialog({
  title,
  description,
  onClose,
  children,
}: ICatalogDialogProps & {
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
}): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <Dialog
      open
      // Open while mounted: any change is a request to close.
      onOpenChange={onClose}
    >
      <DialogContent closeLabel={t("app:dialog.close")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Cancel and submit, with the submit's pending state. */
export function CatalogFormFooter({
  pending,
  submit,
}: {
  readonly pending: boolean;
  readonly submit: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <DialogFooter>
      <DialogClose render={<Button variant="outline" />}>
        {t("app:dialog.cancel")}
      </DialogClose>
      <Button
        type="submit"
        disabled={pending}
      >
        <Spinner visible={pending} />
        {submit}
      </Button>
    </DialogFooter>
  );
}

/**
 * Creates a family, or edits `family` when given. Leaving the screen with
 * unsaved changes asks first (MASTERPLAN 4.6, owner decision Phase 6).
 */
export function FamilyDialog({
  family,
  onClose,
}: ICatalogDialogProps & {
  readonly family?: FamilyRow;
}): React.JSX.Element {
  const { t } = useTranslation();
  const create = useCreateFamily();
  const update = useUpdateFamily();
  const save = family === undefined ? create : update;
  const form = useForm<FamilyFormValues, unknown, FamilyFormOutput>({
    resolver: zodResolver(familyFormSchema),
    defaultValues: {
      name: family?.name ?? "",
      description: family?.description ?? "",
    },
  });
  const { errors, isDirty } = form.formState;
  const mode = family === undefined ? "create" : "edit";

  return (
    <CatalogFormDialog
      title={
        family === undefined
          ? t("app:families.create.title")
          : t("app:families.edit.title", { name: family.name })
      }
      description={t(`app:families.${mode}.description`)}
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
                title: t(`app:families.${mode}.done`, { name: values.name }),
              });
              onClose();
            };
            if (family === undefined) {
              create.mutate(values, { onSuccess: done });
            } else {
              update.mutate({ id: family.id, ...values }, { onSuccess: done });
            }
          })(event);
        }}
      >
        <FieldGroup className="mb-5">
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
          submit={t(`app:families.${mode}.submit`)}
        />
      </form>
    </CatalogFormDialog>
  );
}

/**
 * Confirms deleting a family (a destructive action, MASTERPLAN 4.6). One
 * that still has classes cannot be deleted (D10): the dialog says why
 * instead of offering the action.
 */
export function DeleteFamilyDialog({
  family,
  onClose,
}: ICatalogDialogProps & { readonly family: FamilyRow }): React.JSX.Element {
  const { t } = useTranslation();
  const remove = useDeleteFamily();
  const inUse = family.classCount > 0;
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
                ? "app:families.delete.blockedTitle"
                : "app:families.delete.title",
              { name: family.name }
            )}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {inUse
              ? t("app:families.delete.blocked", { count: family.classCount })
              : t("app:families.delete.description")}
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
                  { id: family.id },
                  {
                    onSuccess: () => {
                      showToast({
                        type: "success",
                        title: t("app:families.delete.done", {
                          name: family.name,
                        }),
                      });
                      onClose();
                    },
                  }
                );
              }}
            >
              <Spinner visible={remove.isPending} />
              {t("app:families.delete.submit")}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
