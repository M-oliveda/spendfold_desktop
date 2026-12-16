import { FolderOpenIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePreferences, useUpdatePreferences } from "@/app/preferences.ts";
import { ChoiceSelect } from "@/components/form/choice-select.tsx";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card.tsx";
import { FieldGroup } from "@/components/ui/field.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { ChangePasswordForm } from "@/features/auth/change-password-form.tsx";
import { FormError } from "@/features/auth/form-error.tsx";
import { useSessionUser } from "@/features/auth/hooks.ts";
import { ErrorHelpLink } from "@/features/help/error-help-link.tsx";
import { useSettings } from "@/hooks/use-settings.ts";
import { errorCodeOf } from "@/lib/errors.ts";
import { SUPPORTED_LANGUAGES } from "@shared/i18n/config.ts";
import { languageSchema } from "@shared/schemas/app.ts";
import { THEMES, themeSchema } from "@shared/schemas/preferences.ts";

import { AppSettingsForm } from "./app-settings-form.tsx";
import { BackupSection } from "./backup-section.tsx";
import { useOpenDataFolder } from "./hooks.ts";

import type { SettingsView } from "@shared/schemas/settings.ts";
import type { ReactNode } from "react";

/** One card of the screen: a heading, an introduction and its content. */
function Section({
  title,
  description,
  children,
}: {
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
}): React.JSX.Element {
  return (
    <Card>
      <CardHeader>
        {/* CardTitle is an h1; the screen's sections are h2. */}
        <h2
          data-slot="card-title"
          className="font-heading text-base leading-snug font-medium"
        >
          {title}
        </h2>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** Language and theme: app-wide, saved by main (MASTERPLAN 2.4). */
function AppearanceSection(): React.JSX.Element | null {
  const { t } = useTranslation();
  const { data: preferences } = usePreferences();
  const update = useUpdatePreferences();
  if (preferences === undefined) {
    return null;
  }
  return (
    <Section
      title={t("app:settings.appearance.title")}
      description={t("app:settings.appearance.description")}
    >
      <FieldGroup className="max-w-sm">
        <ChoiceSelect
          label={t("common:language.label")}
          value={preferences.language}
          items={SUPPORTED_LANGUAGES.map((language) => ({
            value: language,
            label: t(`common:language.${language}`),
          }))}
          onChange={(value) => {
            update.mutate({ language: languageSchema.parse(value) });
          }}
        />
        <ChoiceSelect
          label={t("common:theme.label")}
          value={preferences.theme}
          items={THEMES.map((theme) => ({
            value: theme,
            label: t(`common:theme.${theme}`),
          }))}
          onChange={(value) => {
            update.mutate({ theme: themeSchema.parse(value) });
          }}
        />
      </FieldGroup>
    </Section>
  );
}

/** The signed-in account's own password (every role). */
function AccountSection({
  username,
}: {
  readonly username: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  // A new key clears the form after a change.
  const [round, setRound] = useState(0);
  return (
    <Section
      title={t("app:changePassword.title")}
      description={t("app:changePassword.description")}
    >
      <div className="max-w-sm">
        <ChangePasswordForm
          key={round}
          username={username}
          currentLabel={t("app:account.currentPassword")}
          onChanged={() => {
            setRound((current) => current + 1);
            showToast({ type: "success", title: t("app:changePassword.done") });
          }}
        />
      </div>
    </Section>
  );
}

/** Where the data lives, and a button to show it (MASTERPLAN 4.4). */
function DataFolderSection({
  settings,
}: {
  readonly settings: SettingsView;
}): React.JSX.Element {
  const { t } = useTranslation();
  const open = useOpenDataFolder();
  return (
    <Section
      title={t("app:settings.data.title")}
      description={t("app:settings.data.description")}
    >
      <div className="flex flex-col gap-3">
        <p className="font-mono text-sm break-all">{settings.dataFolder}</p>
        <div>
          <Button
            variant="outline"
            disabled={open.isPending}
            onClick={() => {
              open.mutate();
            }}
          >
            <FolderOpenIcon aria-hidden="true" />
            {t("app:settings.data.open")}
          </Button>
        </div>
        <FormError error={open.error} />
      </div>
    </Section>
  );
}

/**
 * The Settings screen (MASTERPLAN 4.6 `/settings`; owner decision, Phase 9):
 * every role sees appearance, their password and the data folder; admins
 * also change the app-wide settings and export or import backups.
 */
export function SettingsPage(): React.JSX.Element {
  const { t } = useTranslation();
  const user = useSessionUser();
  const settings = useSettings();

  function body(): ReactNode {
    if (settings.isPending) {
      return (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner />
          {t("app:settings.loading")}
        </p>
      );
    }
    if (settings.isError) {
      return (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {t(`errors:${errorCodeOf(settings.error)}`)}
            <ErrorHelpLink code={errorCodeOf(settings.error)} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void settings.refetch();
              }}
            >
              {t("app:settings.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      );
    }
    return (
      <>
        {user?.role === "ADMIN" ? (
          <Section
            title={t("app:settings.app.title")}
            description={t("app:settings.app.description")}
          >
            <AppSettingsForm settings={settings.data} />
          </Section>
        ) : null}
        <DataFolderSection settings={settings.data} />
        {user?.role === "ADMIN" ? (
          <Section
            title={t("app:backup.title")}
            description={t("app:backup.description")}
          >
            <BackupSection />
          </Section>
        ) : null}
      </>
    );
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <h1 className="font-heading text-xl font-semibold">
        {t("common:nav.settings")}
      </h1>
      <AppearanceSection />
      {user === undefined ? null : <AccountSection username={user.username} />}
      {body()}
    </div>
  );
}
