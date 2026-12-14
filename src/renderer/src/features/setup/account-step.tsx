import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { TextField } from "@/components/form/text-field.tsx";
import { FieldGroup } from "@/components/ui/field.tsx";

import { adminFormSchema } from "./zod.ts";

import type { AdminAccount, AdminFormValues } from "./zod.ts";
import type { z } from "@shared/zod.ts";
import type { ReactNode } from "react";

/** The form id, so the wizard's footer button can submit it. */
export const ACCOUNT_FORM_ID = "setup-account";

/** Props of {@link AccountStep}. */
export interface IAccountStepProps {
  readonly initial: AdminAccount | undefined;
  readonly onSubmit: (account: AdminAccount) => void;
  /** Shown under the fields, such as the error of the next step. */
  readonly children?: ReactNode;
}

/** The first administrator: username, display name and password. */
export function AccountStep({
  initial,
  onSubmit,
  children,
}: IAccountStepProps): React.JSX.Element {
  const { t } = useTranslation();
  const form = useForm<
    AdminFormValues,
    unknown,
    z.output<typeof adminFormSchema>
  >({
    resolver: zodResolver(adminFormSchema),
    defaultValues: {
      username: initial?.username ?? "",
      displayName: initial?.displayName ?? "",
      password: "",
      confirmPassword: "",
    },
  });
  const { errors } = form.formState;
  return (
    <form
      id={ACCOUNT_FORM_ID}
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit((values) => {
          onSubmit({
            username: values.username,
            displayName: values.displayName,
            password: values.password,
          });
        })(event);
      }}
    >
      <FieldGroup>
        <TextField
          label={t("app:account.username")}
          description={t("app:account.usernameRules")}
          autoComplete="username"
          registration={form.register("username")}
          error={errors.username?.message}
        />
        <TextField
          label={t("app:account.displayName")}
          autoComplete="name"
          registration={form.register("displayName")}
          error={errors.displayName?.message}
        />
        <TextField
          label={t("app:account.password")}
          description={t("app:account.passwordRules")}
          type="password"
          autoComplete="new-password"
          registration={form.register("password")}
          error={errors.password?.message}
        />
        <TextField
          label={t("app:account.confirmPassword")}
          type="password"
          autoComplete="new-password"
          registration={form.register("confirmPassword")}
          error={errors.confirmPassword?.message}
        />
        {children}
      </FieldGroup>
    </form>
  );
}
