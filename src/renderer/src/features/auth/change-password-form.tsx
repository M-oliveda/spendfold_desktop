import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { TextField } from "@/components/form/text-field.tsx";
import { Button } from "@/components/ui/button.tsx";
import { FieldGroup } from "@/components/ui/field.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { passwordMatchesUsername } from "@shared/schemas/auth.ts";

import { FormError } from "./form-error.tsx";
import { useChangePassword } from "./hooks.ts";
import { useRetryCountdown } from "./use-retry-countdown.ts";
import { changePasswordFormSchema } from "./zod.ts";

import type { ChangePasswordFormValues } from "./zod.ts";
import type { SessionUser } from "@shared/schemas/auth.ts";
import type { z } from "@shared/zod.ts";
import type { ReactNode } from "react";

/** Props of {@link ChangePasswordForm}. */
export interface IChangePasswordFormProps {
  readonly username: string;
  /** Runs after main saved the new password. */
  readonly onChanged: (user: SessionUser) => void;
  /** Extra buttons next to Save, such as Cancel or Lock. */
  readonly actions?: ReactNode;
  /** Label of the current password: "temporary" on the forced screen. */
  readonly currentLabel: string;
}

/**
 * Changes the signed-in account's own password (`auth:changePassword`):
 * used by the forced screen after a temporary password and by the user
 * menu's dialog.
 */
export function ChangePasswordForm({
  username,
  onChanged,
  actions,
  currentLabel,
}: IChangePasswordFormProps): React.JSX.Element {
  const { t } = useTranslation();
  const change = useChangePassword();
  const waitSeconds = useRetryCountdown(change.error);
  const form = useForm<
    ChangePasswordFormValues,
    unknown,
    z.output<typeof changePasswordFormSchema>
  >({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });
  const { errors } = form.formState;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit((values) => {
          if (passwordMatchesUsername(values.newPassword, username)) {
            form.setError("newPassword", { message: "passwordIsUsername" });
            return;
          }
          change.mutate(
            {
              currentPassword: values.currentPassword,
              newPassword: values.newPassword,
            },
            { onSuccess: onChanged }
          );
        })(event);
      }}
    >
      <FieldGroup>
        <TextField
          label={currentLabel}
          type="password"
          autoComplete="current-password"
          registration={form.register("currentPassword")}
          error={errors.currentPassword?.message}
        />
        <TextField
          label={t("app:account.newPassword")}
          description={t("app:account.passwordRules")}
          type="password"
          autoComplete="new-password"
          registration={form.register("newPassword")}
          error={errors.newPassword?.message}
        />
        <TextField
          label={t("app:account.confirmPassword")}
          type="password"
          autoComplete="new-password"
          registration={form.register("confirmPassword")}
          error={errors.confirmPassword?.message}
        />
        <FormError error={change.error} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {actions}
          <Button
            type="submit"
            disabled={change.isPending || waitSeconds > 0}
          >
            <Spinner visible={change.isPending} />
            {t("app:account.savePassword")}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
