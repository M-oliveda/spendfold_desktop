import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { SESSION_PATHS } from "@/app/session-gate.tsx";
import { TextField } from "@/components/form/text-field.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";
import { FieldGroup } from "@/components/ui/field.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { buttonVariants } from "@/lib/button-variants.ts";

import { AuthLayout } from "./auth-layout.tsx";
import { FormError } from "./form-error.tsx";
import { useRecover } from "./hooks.ts";
import { useRetryCountdown } from "./use-retry-countdown.ts";
import { recoverFormSchema } from "./zod.ts";

import type { RecoverFormValues } from "./zod.ts";
import type { z } from "@shared/zod.ts";

/**
 * "Forgot password" (MASTERPLAN 4.5, 4.6 `/lock`): the recovery key resets
 * an administrator's password and signs them in. Other accounts ask an
 * administrator to reset theirs.
 */
export function RecoverPage(): React.JSX.Element {
  const { t } = useTranslation();
  const recover = useRecover();
  const waitSeconds = useRetryCountdown(recover.error);
  const form = useForm<
    RecoverFormValues,
    unknown,
    z.output<typeof recoverFormSchema>
  >({
    resolver: zodResolver(recoverFormSchema),
    defaultValues: {
      recoveryKey: "",
      username: "",
      newPassword: "",
      confirmPassword: "",
    },
  });
  const { errors } = form.formState;

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>{t("app:recover.title")}</CardTitle>
          <CardDescription>{t("app:recover.description")}</CardDescription>
        </CardHeader>
        <form
          noValidate
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              recover.mutate({
                recoveryKey: values.recoveryKey,
                username: values.username,
                newPassword: values.newPassword,
              });
            })(event);
          }}
        >
          <CardContent>
            <FieldGroup>
              <TextField
                label={t("app:recover.key")}
                description={t("app:recover.keyHint")}
                className="font-mono"
                registration={form.register("recoveryKey")}
                error={errors.recoveryKey?.message}
              />
              <TextField
                label={t("app:recover.username")}
                autoComplete="username"
                registration={form.register("username")}
                error={errors.username?.message}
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
              <FormError error={recover.error} />
            </FieldGroup>
          </CardContent>
          <CardFooter className="mt-4 flex-col items-stretch gap-3">
            <Button
              type="submit"
              disabled={recover.isPending || waitSeconds > 0}
            >
              <Spinner visible={recover.isPending} />
              {t("app:recover.submit")}
            </Button>
            <Link
              to={SESSION_PATHS.lock}
              className={buttonVariants({ variant: "link" })}
            >
              {t("app:recover.back")}
            </Link>
          </CardFooter>
        </form>
      </Card>
    </AuthLayout>
  );
}
