import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { TextField } from "@/components/form/text-field.tsx";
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

import {
  useCreateUser,
  useResetPassword,
  useSetUserActive,
  useUpdateUser,
} from "./hooks.ts";
import { RoleField } from "./role-field.tsx";
import {
  temporaryPasswordFormSchema,
  userCreateSchema,
  userEditFormSchema,
} from "./zod.ts";

import type { TemporaryPasswordValues, UserEditValues } from "./zod.ts";
import type { UserCreateInput, UserRow } from "@shared/schemas/users.ts";
import type { z } from "@shared/zod.ts";
import type { ReactNode } from "react";

/** Props every dialog of the Users screen takes. */
export interface IUserDialogProps {
  readonly onClose: () => void;
}

function UserDialogShell({
  title,
  description,
  onClose,
  children,
}: IUserDialogProps & {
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

function Footer({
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

/** Creates an account with a temporary password. */
export function CreateUserDialog({
  onClose,
}: IUserDialogProps): React.JSX.Element {
  const { t } = useTranslation();
  const create = useCreateUser();
  const form = useForm<
    UserCreateInput,
    unknown,
    z.output<typeof userCreateSchema>
  >({
    resolver: zodResolver(userCreateSchema),
    defaultValues: {
      username: "",
      displayName: "",
      role: "VIEWER",
      temporaryPassword: "",
    },
  });
  const { errors } = form.formState;
  return (
    <UserDialogShell
      title={t("app:users.create.title")}
      description={t("app:users.create.description")}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit((values) => {
            create.mutate(values, {
              onSuccess: (user) => {
                showToast({
                  type: "success",
                  title: t("app:users.create.done", { name: user.displayName }),
                });
                onClose();
              },
            });
          })(event);
        }}
      >
        <FieldGroup className="mb-5">
          <TextField
            label={t("app:account.username")}
            description={t("app:account.usernameRules")}
            registration={form.register("username")}
            error={errors.username?.message}
          />
          <TextField
            label={t("app:account.displayName")}
            registration={form.register("displayName")}
            error={errors.displayName?.message}
          />
          <Controller
            control={form.control}
            name="role"
            render={({ field }) => (
              <RoleField
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <TextField
            label={t("app:users.temporaryPassword")}
            description={t("app:users.temporaryPasswordHint")}
            type="password"
            autoComplete="new-password"
            registration={form.register("temporaryPassword")}
            error={errors.temporaryPassword?.message}
          />
          <FormError error={create.error} />
        </FieldGroup>
        <Footer
          pending={create.isPending}
          submit={t("app:users.create.submit")}
        />
      </form>
    </UserDialogShell>
  );
}

/** Changes an account's name and role. */
export function EditUserDialog({
  user,
  onClose,
}: IUserDialogProps & { readonly user: UserRow }): React.JSX.Element {
  const { t } = useTranslation();
  const update = useUpdateUser();
  const form = useForm<
    UserEditValues,
    unknown,
    z.output<typeof userEditFormSchema>
  >({
    resolver: zodResolver(userEditFormSchema),
    defaultValues: { displayName: user.displayName, role: user.role },
  });
  const { errors } = form.formState;
  return (
    <UserDialogShell
      title={t("app:users.edit.title", { username: user.username })}
      description={t("app:users.edit.description")}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit((values) => {
            update.mutate(
              { id: user.id, ...values },
              {
                onSuccess: () => {
                  showToast({ type: "success", title: t("app:users.saved") });
                  onClose();
                },
              }
            );
          })(event);
        }}
      >
        <FieldGroup className="mb-5">
          <TextField
            label={t("app:account.displayName")}
            registration={form.register("displayName")}
            error={errors.displayName?.message}
          />
          <Controller
            control={form.control}
            name="role"
            render={({ field }) => (
              <RoleField
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <FormError error={update.error} />
        </FieldGroup>
        <Footer
          pending={update.isPending}
          submit={t("app:dialog.save")}
        />
      </form>
    </UserDialogShell>
  );
}

/**
 * Sets a temporary password: a reset, or the reactivation of an inactive
 * account (which lost its keyring entry, MASTERPLAN 4.5).
 */
export function TemporaryPasswordDialog({
  user,
  mode,
  onClose,
}: IUserDialogProps & {
  readonly user: UserRow;
  readonly mode: "reset" | "activate";
}): React.JSX.Element {
  const { t } = useTranslation();
  const reset = useResetPassword();
  const activate = useSetUserActive();
  const mutation = mode === "reset" ? reset : activate;
  const form = useForm<
    TemporaryPasswordValues,
    unknown,
    z.output<typeof temporaryPasswordFormSchema>
  >({
    resolver: zodResolver(temporaryPasswordFormSchema),
    defaultValues: { temporaryPassword: "" },
  });
  const done = (): void => {
    showToast({ type: "success", title: t(`app:users.${mode}.done`) });
    onClose();
  };
  return (
    <UserDialogShell
      title={t(`app:users.${mode}.title`, { username: user.username })}
      description={t(`app:users.${mode}.description`)}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit(({ temporaryPassword }) => {
            if (mode === "reset") {
              reset.mutate(
                { id: user.id, temporaryPassword },
                { onSuccess: done }
              );
            } else {
              activate.mutate(
                { id: user.id, active: true, temporaryPassword },
                { onSuccess: done }
              );
            }
          })(event);
        }}
      >
        <FieldGroup className="mb-5">
          <TextField
            label={t("app:users.temporaryPassword")}
            description={t("app:users.temporaryPasswordHint")}
            type="password"
            autoComplete="new-password"
            registration={form.register("temporaryPassword")}
            error={form.formState.errors.temporaryPassword?.message}
          />
          <FormError error={mutation.error} />
        </FieldGroup>
        <Footer
          pending={mutation.isPending}
          submit={t(`app:users.${mode}.submit`)}
        />
      </form>
    </UserDialogShell>
  );
}
