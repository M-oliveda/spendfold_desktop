import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { CurrencyField } from "@/components/form/currency-field.tsx";
import { TextField } from "@/components/form/text-field.tsx";
import { UnsavedChangesGuard } from "@/components/layout/unsaved-changes-guard.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Switch } from "@/components/ui/switch.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { FormError } from "@/features/auth/form-error.tsx";
import { validationKey } from "@/lib/errors.ts";

import { useUpdateSettings } from "./hooks.ts";
import { appSettingsFormSchema, appSettingsFormValues } from "./zod.ts";

import type { AppSettingsFormValues } from "./zod.ts";
import type { SettingsUpdate, SettingsView } from "@shared/schemas/settings.ts";

/** A labelled switch with its description, for a form row. */
function SwitchField({
  label,
  description,
  checked,
  onChange,
}: {
  readonly label: string;
  readonly description: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}): React.JSX.Element {
  const id = useId();
  return (
    <Field orientation="horizontal">
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby={`${id}-description`}
      />
      <div className="flex flex-col gap-1">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription id={`${id}-description`}>
          {description}
        </FieldDescription>
      </div>
    </Field>
  );
}

/**
 * The app-wide settings only admins change (owner decision, Phase 9):
 * currency (only while there are no expenses, MASTERPLAN 2.4), report
 * title, auto-lock and the update check. Leaving with unsaved changes asks
 * first.
 */
export function AppSettingsForm({
  settings,
}: {
  readonly settings: SettingsView;
}): React.JSX.Element {
  const { t } = useTranslation();
  const save = useUpdateSettings();
  const minutesId = useId();
  const form = useForm<AppSettingsFormValues, unknown, SettingsUpdate>({
    resolver: zodResolver(appSettingsFormSchema),
    defaultValues: appSettingsFormValues(settings),
  });
  const { errors, isDirty } = form.formState;
  const autoLockEnabled = useWatch({
    control: form.control,
    name: "autoLockEnabled",
  });
  const minutesError = errors.autoLockMinutes?.message;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit((patch) => {
          save.mutate(patch, {
            onSuccess: (saved) => {
              form.reset(appSettingsFormValues(saved));
              showToast({ type: "success", title: t("app:settings.saved") });
            },
          });
        })(event);
      }}
    >
      <UnsavedChangesGuard when={isDirty && !save.isPending} />
      <FieldGroup className="mb-5">
        <Controller
          control={form.control}
          name="currency"
          render={({ field }) => (
            <CurrencyField
              value={field.value}
              onChange={field.onChange}
              disabled={settings.currencyLocked}
              label={t("app:settings.app.currency")}
              description={t(
                settings.currencyLocked
                  ? "app:settings.app.currencyLocked"
                  : "app:settings.app.currencyHint"
              )}
            />
          )}
        />
        <TextField
          label={t("app:settings.app.reportTitle")}
          description={t("app:settings.app.reportTitleHint")}
          registration={form.register("reportTitle")}
          error={errors.reportTitle?.message}
        />
        <Controller
          control={form.control}
          name="autoLockEnabled"
          render={({ field }) => (
            <SwitchField
              label={t("app:settings.app.autoLock")}
              description={t("app:settings.app.autoLockHint")}
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {autoLockEnabled ? (
          <Field
            invalid={minutesError !== undefined}
            className="max-w-48"
          >
            <FieldLabel htmlFor={minutesId}>
              {t("app:settings.app.autoLockMinutes")}
            </FieldLabel>
            <Input
              id={minutesId}
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={minutesError !== undefined}
              aria-describedby={`${minutesId}-error`}
              {...form.register("autoLockMinutes")}
            />
            <FieldError id={`${minutesId}-error`}>
              {minutesError === undefined
                ? null
                : t(validationKey(minutesError))}
            </FieldError>
          </Field>
        ) : null}
        <Controller
          control={form.control}
          name="updateCheck"
          render={({ field }) => (
            <SwitchField
              label={t("app:settings.app.updateCheck")}
              description={t(
                settings.updateCheck.activeInThisBuild
                  ? "app:settings.app.updateCheckHint"
                  : "app:settings.app.updateCheckOff"
              )}
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <FormError error={save.error} />
      </FieldGroup>
      <Button
        type="submit"
        disabled={save.isPending || !isDirty}
      >
        <Spinner visible={save.isPending} />
        {t("app:settings.save")}
      </Button>
    </form>
  );
}
