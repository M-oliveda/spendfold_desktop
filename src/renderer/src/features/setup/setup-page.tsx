import { useQueryClient } from "@tanstack/react-query";
import { CircleCheckIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePreferences, useUpdatePreferences } from "@/app/preferences.ts";
import { CurrencyField } from "@/components/form/currency-field.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";
import { Progress, ProgressLabel } from "@/components/ui/progress.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { AuthLayout } from "@/features/auth/auth-layout.tsx";
import { FormError } from "@/features/auth/form-error.tsx";
import { applySignedIn } from "@/features/auth/hooks.ts";
import { COMMON_CURRENCIES } from "@shared/currencies.ts";
import { SUPPORTED_LANGUAGES } from "@shared/i18n/config.ts";
import { languageSchema } from "@shared/schemas/app.ts";
import { THEMES, themeSchema } from "@shared/schemas/preferences.ts";

import { ACCOUNT_FORM_ID, AccountStep } from "./account-step.tsx";
import { ChoiceStep } from "./choice-step.tsx";
import { useSetupComplete, useSetupPrepare } from "./hooks.ts";
import { RECOVERY_FORM_ID, RecoveryStep } from "./recovery-step.tsx";

import type { AdminAccount } from "./zod.ts";
import type { SessionUser } from "@shared/schemas/auth.ts";
import type { SetupPrepare } from "@shared/schemas/setup.ts";

/** The wizard's steps, in order (MASTERPLAN 4.6 `/setup`). */
export const SETUP_STEPS = [
  "language",
  "theme",
  "currency",
  "account",
  "recovery",
  "done",
] as const;

type SetupStep = (typeof SETUP_STEPS)[number];

/** Steps before main is asked for anything. */
type FormStep = "language" | "theme" | "currency" | "account";

/**
 * Where the wizard is. The recovery step carries the key main prepared and
 * the account it is for, so it cannot exist without them.
 */
type WizardState =
  | { readonly step: FormStep }
  | {
      readonly step: "recovery";
      readonly prepared: SetupPrepare;
      readonly account: AdminAccount;
    };

/** The step after each choice step. */
const NEXT: Readonly<Record<"language" | "theme" | "currency", FormStep>> = {
  language: "theme",
  theme: "currency",
  currency: "account",
};

/** The step before each one (the first has none: Back is hidden there). */
const PREVIOUS: Readonly<Record<WizardState["step"], FormStep>> = {
  language: "language",
  theme: "language",
  currency: "theme",
  account: "currency",
  recovery: "account",
};

/**
 * The first-run wizard (MASTERPLAN 4.6, D17: no default credentials):
 * language → theme → currency → first admin → recovery key → done. Nothing
 * is written until the recovery key is confirmed; the new admin is signed in
 * once they leave the last step.
 */
export function SetupPage(): React.JSX.Element {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: preferences } = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const prepare = useSetupPrepare();
  const complete = useSetupComplete();
  const [state, setState] = useState<WizardState>({ step: "language" });
  const [currency, setCurrency] = useState<string>(COMMON_CURRENCIES[0]);
  const [account, setAccount] = useState<AdminAccount | undefined>();
  const [created, setCreated] = useState<SessionUser | undefined>();
  // Once the folder exists there is no way back: the last step shows.
  const step: SetupStep = created === undefined ? state.step : "done";
  const index = SETUP_STEPS.indexOf(step);

  function body(): React.JSX.Element {
    if (created !== undefined) {
      return (
        <p className="flex items-center gap-2">
          <CircleCheckIcon
            aria-hidden="true"
            className="size-5 text-success"
          />
          {t("app:setup.done.ready")}
        </p>
      );
    }
    switch (state.step) {
      case "language":
        return (
          <ChoiceStep
            legend={t("common:language.label")}
            value={preferences?.language}
            choices={SUPPORTED_LANGUAGES.map((language) => ({
              value: language,
              label: t(`common:language.${language}`),
              lang: language,
            }))}
            onChange={(value) => {
              updatePreferences.mutate({
                language: languageSchema.parse(value),
              });
            }}
          />
        );
      case "theme":
        return (
          <ChoiceStep
            legend={t("common:theme.label")}
            value={preferences?.theme}
            choices={THEMES.map((theme) => ({
              value: theme,
              label: t(`common:theme.${theme}`),
            }))}
            onChange={(value) => {
              updatePreferences.mutate({ theme: themeSchema.parse(value) });
            }}
          />
        );
      case "currency":
        return (
          <CurrencyField
            value={currency}
            onChange={setCurrency}
            label={t("app:setup.currency.label")}
            description={t("app:setup.currency.description")}
          />
        );
      case "account":
        return (
          <AccountStep
            initial={account}
            onSubmit={(next) => {
              setAccount(next);
              prepare.mutate(undefined, {
                onSuccess: (prepared) => {
                  setState({ step: "recovery", prepared, account: next });
                },
              });
            }}
          >
            <FormError error={prepare.error} />
          </AccountStep>
        );
      case "recovery": {
        const admin = state.account;
        return (
          <RecoveryStep
            prepared={state.prepared}
            onConfirm={(confirmation) => {
              complete.mutate(
                { currency, admin, confirmation },
                { onSuccess: setCreated }
              );
            }}
          >
            <FormError error={complete.error} />
          </RecoveryStep>
        );
      }
    }
  }

  function primary(): React.JSX.Element {
    if (created !== undefined) {
      return (
        <Button
          key="done"
          type="button"
          onClick={() => {
            applySignedIn(queryClient, created);
          }}
        >
          {t("app:setup.done.open")}
        </Button>
      );
    }
    switch (state.step) {
      // Each button has its own key: reusing one <button> across steps would
      // let the click that leaves the currency step submit the account form.
      case "account":
        return (
          <Button
            key="account"
            type="submit"
            form={ACCOUNT_FORM_ID}
            disabled={prepare.isPending}
          >
            <Spinner visible={prepare.isPending} />
            {t("app:setup.next")}
          </Button>
        );
      case "recovery":
        return (
          <Button
            key="recovery"
            type="submit"
            form={RECOVERY_FORM_ID}
            disabled={complete.isPending}
          >
            <Spinner visible={complete.isPending} />
            {t("app:setup.recovery.finish")}
          </Button>
        );
      case "language":
      case "theme":
      case "currency": {
        const next = NEXT[state.step];
        return (
          <Button
            key={state.step}
            type="button"
            onClick={() => {
              setState({ step: next });
            }}
          >
            {t("app:setup.next")}
          </Button>
        );
      }
    }
  }

  return (
    <AuthLayout wide>
      <Card>
        <CardHeader className="gap-3">
          <Progress
            value={index + 1}
            max={SETUP_STEPS.length}
          >
            <ProgressLabel className="text-muted-foreground">
              {t("app:setup.progress", {
                current: index + 1,
                total: SETUP_STEPS.length,
              })}
            </ProgressLabel>
          </Progress>
          <CardTitle>{t(`app:setup.${step}.title`)}</CardTitle>
          <CardDescription>
            {t(`app:setup.${step}.description`)}
          </CardDescription>
        </CardHeader>
        <CardContent>{body()}</CardContent>
        <CardFooter className="mt-2 justify-between gap-2">
          {index > 0 && created === undefined ? (
            <Button
              type="button"
              variant="outline"
              disabled={complete.isPending}
              onClick={() => {
                setState({ step: PREVIOUS[state.step] });
              }}
            >
              {t("app:setup.back")}
            </Button>
          ) : (
            <span />
          )}
          {primary()}
        </CardFooter>
      </Card>
    </AuthLayout>
  );
}
