import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { TextField } from "@/components/form/text-field.tsx";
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
import { RecoveryKeyDisplay } from "@/features/auth/recovery-key-display.tsx";

import { useRegenerateRecoveryKey, useSetUserActive } from "./hooks.ts";
import { regenerateRecoveryKeySchema } from "./zod.ts";

import type { IUserDialogProps } from "./user-dialogs.tsx";
import type {
  RegenerateRecoveryKeyInput,
  UserRow,
} from "@shared/schemas/users.ts";
import type { z } from "@shared/zod.ts";

/**
 * Confirms deactivating an account (a destructive action, MASTERPLAN 4.6):
 * its keyring entry is removed, so it cannot sign in until reactivated.
 */
export function DeactivateDialog({
  user,
  onClose,
}: IUserDialogProps & { readonly user: UserRow }): React.JSX.Element {
  const { t } = useTranslation();
  const deactivate = useSetUserActive();
  return (
    <AlertDialog
      open
      // Open while mounted: any change is a request to close.
      onOpenChange={onClose}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("app:users.deactivate.title", { username: user.username })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("app:users.deactivate.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FormError error={deactivate.error} />
        <AlertDialogFooter>
          <AlertDialogCancel>{t("app:dialog.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={deactivate.isPending}
            onClick={() => {
              deactivate.mutate(
                { id: user.id, active: false },
                {
                  onSuccess: () => {
                    showToast({
                      type: "success",
                      title: t("app:users.deactivate.done"),
                    });
                    onClose();
                  },
                }
              );
            }}
          >
            <Spinner visible={deactivate.isPending} />
            {t("app:users.deactivate.submit")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Creates a new recovery key (MASTERPLAN 4.5): the admin confirms with
 * their password, the old key stops working, and the new one is shown once.
 */
export function RecoveryKeyDialog({
  onClose,
}: IUserDialogProps): React.JSX.Element {
  const { t } = useTranslation();
  const regenerate = useRegenerateRecoveryKey();
  const [stored, setStored] = useState(false);
  const [storedError, setStoredError] = useState(false);
  const form = useForm<
    RegenerateRecoveryKeyInput,
    unknown,
    z.output<typeof regenerateRecoveryKeySchema>
  >({
    resolver: zodResolver(regenerateRecoveryKeySchema),
    defaultValues: { currentPassword: "" },
  });
  const recoveryKey = regenerate.data?.recoveryKey;

  return (
    <Dialog
      open
      onOpenChange={() => {
        // Once the key exists it may only be closed with "Done".
        if (recoveryKey === undefined) {
          onClose();
        }
      }}
    >
      <DialogContent closeLabel={t("app:dialog.close")}>
        <DialogHeader>
          <DialogTitle>{t("app:users.recovery.title")}</DialogTitle>
          <DialogDescription>
            {t(
              recoveryKey === undefined
                ? "app:users.recovery.description"
                : "app:users.recovery.created"
            )}
          </DialogDescription>
        </DialogHeader>
        {recoveryKey === undefined ? (
          <form
            noValidate
            onSubmit={(event) => {
              void form.handleSubmit((values) => {
                regenerate.mutate(values);
              })(event);
            }}
          >
            <FieldGroup className="mb-5">
              <TextField
                label={t("app:account.yourPassword")}
                type="password"
                autoComplete="current-password"
                registration={form.register("currentPassword")}
                error={form.formState.errors.currentPassword?.message}
              />
              <FormError error={regenerate.error} />
            </FieldGroup>
            <DialogFooter>
              <Button
                type="submit"
                disabled={regenerate.isPending}
              >
                <Spinner visible={regenerate.isPending} />
                {t("app:users.recovery.submit")}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <>
            <RecoveryKeyDisplay
              recoveryKey={recoveryKey}
              stored={stored}
              onStoredChange={(next) => {
                setStored(next);
                setStoredError(false);
              }}
              storedError={storedError}
            />
            <DialogFooter>
              <Button
                type="button"
                onClick={() => {
                  if (stored) {
                    regenerate.reset();
                    onClose();
                  } else {
                    setStoredError(true);
                  }
                }}
              >
                {t("app:users.recovery.done")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
