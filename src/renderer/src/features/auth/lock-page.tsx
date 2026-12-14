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
import { useSessionUiStore } from "@/stores/session.ts";

import { AuthLayout } from "./auth-layout.tsx";
import { FormError } from "./form-error.tsx";
import { useSignIn } from "./hooks.ts";
import { useRetryCountdown } from "./use-retry-countdown.ts";
import { signInSchema } from "./zod.ts";

import type { z } from "@shared/zod.ts";

type SignInValues = z.input<typeof signInSchema>;

/**
 * Sign in and unlock (MASTERPLAN 4.6 `/lock`): username and password, the
 * reason of the last lock, the login delay after a failure, and the way to
 * the recovery form.
 */
export function LockPage(): React.JSX.Element {
  const { t } = useTranslation();
  const lastUsername = useSessionUiStore((state) => state.lastUsername);
  const lockReason = useSessionUiStore((state) => state.lockReason);
  const signIn = useSignIn();
  const waitSeconds = useRetryCountdown(signIn.error);
  const form = useForm<SignInValues, unknown, z.output<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: { username: lastUsername, password: "" },
  });
  const { errors } = form.formState;

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>{t("app:lock.title")}</CardTitle>
          <CardDescription>{t("app:lock.description")}</CardDescription>
        </CardHeader>
        <form
          noValidate
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              signIn.mutate(values, {
                onError: () => {
                  form.resetField("password");
                  form.setFocus("password");
                },
              });
            })(event);
          }}
        >
          <CardContent>
            <FieldGroup>
              {lockReason === undefined || lockReason === "manual" ? null : (
                <p
                  role="status"
                  className="text-sm text-muted-foreground"
                >
                  {t(`app:lock.reason.${lockReason}`)}
                </p>
              )}
              <TextField
                label={t("app:account.username")}
                autoComplete="username"
                registration={form.register("username")}
                error={errors.username?.message}
              />
              <TextField
                label={t("app:account.password")}
                type="password"
                autoComplete="current-password"
                registration={form.register("password")}
                error={errors.password?.message}
              />
              <FormError error={signIn.error} />
              {waitSeconds > 0 ? (
                <p
                  role="status"
                  className="text-sm text-muted-foreground"
                >
                  {t("app:lock.wait", { count: waitSeconds })}
                </p>
              ) : null}
            </FieldGroup>
          </CardContent>
          <CardFooter className="mt-4 flex-col items-stretch gap-3">
            <Button
              type="submit"
              disabled={signIn.isPending || waitSeconds > 0}
            >
              <Spinner visible={signIn.isPending} />
              {t("app:lock.submit")}
            </Button>
            <Link
              to={SESSION_PATHS.recover}
              className={buttonVariants({ variant: "link" })}
            >
              {t("app:lock.forgot")}
            </Link>
          </CardFooter>
        </form>
      </Card>
    </AuthLayout>
  );
}
