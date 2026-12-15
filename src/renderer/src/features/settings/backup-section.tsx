import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArchiveRestoreIcon,
  DownloadIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { TextField } from "@/components/form/text-field.tsx";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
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
import { useRegional } from "@/hooks/use-regional.ts";
import { formatDateTime } from "@shared/dates.ts";

import {
  useDiscardBackup,
  useExportBackup,
  useImportBackup,
  useInspectBackup,
} from "./hooks.ts";
import { backupAccountFormSchema } from "./zod.ts";

import type { BackupAccountValues } from "./zod.ts";
import type { BackupInspectResult } from "@shared/schemas/backup.ts";

/** A staged backup, as `backup:inspect` described it. */
type StagedBackup = Extract<BackupInspectResult, { canceled: false }>;

/** The size of a file in megabytes, through `Intl`. */
function formatMegabytes(bytes: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "megabyte",
    maximumFractionDigits: 1,
  }).format(bytes / 1_000_000);
}

/**
 * Confirms an import (owner decisions, Phase 9): what the backup is, that
 * it replaces every record, and an active administrator's username and
 * password **from the backup**. Closing it forgets the staged backup.
 */
function ImportBackupDialog({
  backup,
  onClose,
}: {
  readonly backup: StagedBackup;
  readonly onClose: () => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const importer = useImportBackup();
  const discard = useDiscardBackup();
  const form = useForm<BackupAccountValues>({
    resolver: zodResolver(backupAccountFormSchema),
    defaultValues: { username: "", password: "" },
  });
  const close = (): void => {
    if (!importer.isPending) {
      discard.mutate(backup.token);
      onClose();
    }
  };
  return (
    <Dialog
      open
      onOpenChange={close}
    >
      <DialogContent closeLabel={t("app:dialog.close")}>
        <DialogHeader>
          <DialogTitle>{t("app:backup.import.title")}</DialogTitle>
          <DialogDescription>
            {t("app:backup.import.description")}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              importer.mutate(
                { token: backup.token, ...values },
                {
                  onError: () => {
                    form.resetField("password");
                    form.setFocus("password");
                  },
                }
              );
            })(event);
          }}
        >
          <FieldGroup className="mb-5">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">
                {t("app:backup.import.created")}
              </dt>
              <dd>{formatDateTime(backup.createdAt, locale)}</dd>
              <dt className="text-muted-foreground">
                {t("app:backup.import.version")}
              </dt>
              <dd>{backup.appVersion}</dd>
              <dt className="text-muted-foreground">
                {t("app:backup.import.size")}
              </dt>
              <dd>{formatMegabytes(backup.sizeBytes, locale)}</dd>
            </dl>
            <Alert>
              <TriangleAlertIcon aria-hidden="true" />
              <AlertDescription>
                {t("app:backup.import.warning")}
              </AlertDescription>
            </Alert>
            <TextField
              label={t("app:backup.import.username")}
              autoComplete="off"
              registration={form.register("username")}
              error={form.formState.errors.username?.message}
            />
            <TextField
              label={t("app:backup.import.password")}
              type="password"
              autoComplete="off"
              registration={form.register("password")}
              error={form.formState.errors.password?.message}
            />
            <FormError error={importer.error} />
            {importer.isPending ? (
              <p
                role="status"
                className="text-sm text-muted-foreground"
              >
                {t("app:backup.import.working")}
              </p>
            ) : null}
          </FieldGroup>
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" />}
              disabled={importer.isPending}
            >
              {t("app:dialog.cancel")}
            </DialogClose>
            <Button
              type="submit"
              variant="destructive"
              disabled={importer.isPending}
            >
              <Spinner visible={importer.isPending} />
              {t("app:backup.import.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Backup export and import (MASTERPLAN 4.10; admins only). Both ask for
 * the file with the system's dialogs; the export shows an indeterminate
 * status while it writes (owner decision, Phase 9: no cancel).
 */
export function BackupSection(): React.JSX.Element {
  const { t } = useTranslation();
  const exporter = useExportBackup();
  const inspector = useInspectBackup();
  const [staged, setStaged] = useState<StagedBackup | undefined>();
  const busy = exporter.isPending || inspector.isPending;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            inspector.reset();
            exporter.mutate(undefined, {
              onSuccess: ({ saved }) => {
                if (saved) {
                  showToast({
                    type: "success",
                    title: t("app:backup.export.done"),
                  });
                }
              },
            });
          }}
        >
          <DownloadIcon aria-hidden="true" />
          {t("app:backup.export.action")}
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            exporter.reset();
            inspector.mutate(undefined, {
              onSuccess: (result) => {
                if (!result.canceled) {
                  setStaged(result);
                }
              },
            });
          }}
        >
          <ArchiveRestoreIcon aria-hidden="true" />
          {t("app:backup.import.action")}
        </Button>
      </div>
      {busy ? (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner />
          {t(
            exporter.isPending
              ? "app:backup.export.working"
              : "app:backup.import.checking"
          )}
        </p>
      ) : null}
      <FormError error={exporter.error ?? inspector.error} />
      {staged === undefined ? null : (
        <ImportBackupDialog
          backup={staged}
          onClose={() => {
            setStaged(undefined);
          }}
        />
      )}
    </div>
  );
}
