import { CopyIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Field, FieldError, FieldLabel } from "@/components/ui/field.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { useSessionHelpBase } from "@/features/help/error-help-link.tsx";
import { errorToastLink } from "@/features/help/error-help.ts";
import { errorCodeOf } from "@/lib/errors.ts";

import { useCopyRecoveryKey } from "./hooks.ts";

/** Props of {@link RecoveryKeyDisplay}. */
export interface IRecoveryKeyDisplayProps {
  /** The key as main formatted it, `XXXX-XXXX-…`. */
  readonly recoveryKey: string;
  readonly stored: boolean;
  readonly onStoredChange: (stored: boolean) => void;
  /** Set when the user tried to go on without confirming. */
  readonly storedError: boolean;
}

/**
 * Shows a recovery key once (MASTERPLAN 4.5): the key, a Copy button that
 * asks main to copy it (the page itself may not write to the clipboard),
 * and the "I have stored it" confirmation. The key is never cached.
 */
export function RecoveryKeyDisplay({
  recoveryKey,
  stored,
  onStoredChange,
  storedError,
}: IRecoveryKeyDisplayProps): React.JSX.Element {
  const { t } = useTranslation();
  const helpBase = useSessionHelpBase();
  const id = useId();
  const copy = useCopyRecoveryKey();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/40 p-4">
        <p
          className="flex-1 font-mono text-lg tracking-wider break-all select-all"
          aria-label={t("app:recoveryKey.label")}
        >
          {recoveryKey}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            // Main validates and normalizes it again before copying.
            copy.mutate(recoveryKey.replaceAll("-", ""), {
              onSuccess: () => {
                showToast({
                  type: "success",
                  title: t("app:recoveryKey.copied"),
                });
              },
              onError: (error) => {
                showToast({
                  type: "error",
                  title: t("app:recoveryKey.notCopied"),
                  description: t(`errors:${errorCodeOf(error)}`),
                  link: errorToastLink(errorCodeOf(error), t, helpBase),
                });
              },
            });
          }}
        >
          <CopyIcon aria-hidden="true" />
          {t("app:recoveryKey.copy")}
        </Button>
      </div>
      <Field
        orientation="horizontal"
        invalid={storedError}
      >
        <Checkbox
          id={`${id}-stored`}
          checked={stored}
          aria-describedby={storedError ? `${id}-error` : undefined}
          onCheckedChange={(checked) => {
            onStoredChange(checked);
          }}
        />
        <FieldLabel htmlFor={`${id}-stored`}>
          {t("app:recoveryKey.stored")}
        </FieldLabel>
      </Field>
      <FieldError id={`${id}-error`}>
        {storedError ? t("app:validation.mustConfirm") : null}
      </FieldError>
    </div>
  );
}
