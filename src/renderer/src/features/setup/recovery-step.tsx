import { TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { TextField } from "@/components/form/text-field.tsx";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { FieldGroup } from "@/components/ui/field.tsx";
import { RecoveryKeyDisplay } from "@/features/auth/recovery-key-display.tsx";
import { normalizeRecoveryKeyGroup } from "@shared/recovery-key.ts";

import type { SetupPrepare } from "@shared/schemas/setup.ts";
import type { ReactNode } from "react";

/** The form id, so the wizard's footer button can submit it. */
export const RECOVERY_FORM_ID = "setup-recovery";

interface IConfirmValues {
  first: string;
  second: string;
}

/** Props of {@link RecoveryStep}. */
export interface IRecoveryStepProps {
  readonly prepared: SetupPrepare;
  /** Runs with the two retyped groups once both match. */
  readonly onConfirm: (confirmation: [string, string]) => void;
  readonly children?: ReactNode;
}

/**
 * Shows the recovery key once and asks the admin to retype two of its
 * groups (owner decision, Phase 5), after saying plainly that losing every
 * password and this key loses the data (MASTERPLAN 4.5).
 */
export function RecoveryStep({
  prepared,
  onConfirm,
  children,
}: IRecoveryStepProps): React.JSX.Element {
  const { t } = useTranslation();
  const [stored, setStored] = useState(false);
  const [storedError, setStoredError] = useState(false);
  const groups = prepared.recoveryKey.split("-");
  const [firstIndex, secondIndex] = prepared.confirmGroups;
  const form = useForm<IConfirmValues>({
    defaultValues: { first: "", second: "" },
  });
  const { errors } = form.formState;

  return (
    <form
      id={RECOVERY_FORM_ID}
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit((values) => {
          let valid = stored;
          setStoredError(!stored);
          for (const [field, index] of [
            ["first", firstIndex],
            ["second", secondIndex],
          ] as const) {
            if (normalizeRecoveryKeyGroup(values[field]) !== groups[index]) {
              form.setError(field, { message: "recoveryKeyGroupMismatch" });
              valid = false;
            }
          }
          if (valid) {
            onConfirm([values.first, values.second]);
          }
        })(event);
      }}
    >
      <FieldGroup>
        <Alert role="note">
          <TriangleAlertIcon aria-hidden="true" />
          <AlertDescription>{t("app:setup.recovery.warning")}</AlertDescription>
        </Alert>
        <RecoveryKeyDisplay
          recoveryKey={prepared.recoveryKey}
          stored={stored}
          onStoredChange={(next) => {
            setStored(next);
            setStoredError(false);
          }}
          storedError={storedError}
        />
        <p className="text-sm text-muted-foreground">
          {t("app:setup.recovery.confirmIntro")}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t("app:setup.recovery.group", { number: firstIndex + 1 })}
            className="font-mono"
            registration={form.register("first")}
            error={errors.first?.message}
          />
          <TextField
            label={t("app:setup.recovery.group", { number: secondIndex + 1 })}
            className="font-mono"
            registration={form.register("second")}
            error={errors.second?.message}
          />
        </div>
        {children}
      </FieldGroup>
    </form>
  );
}
