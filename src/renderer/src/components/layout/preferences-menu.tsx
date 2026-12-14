import { SunMoonIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { usePreferences, useUpdatePreferences } from "@/app/preferences.ts";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { SUPPORTED_LANGUAGES } from "@shared/i18n/config.ts";
import { THEMES } from "@shared/schemas/preferences.ts";

/**
 * The header's theme and language switcher (F6, MASTERPLAN 2.4). Both are
 * app-wide and saved by main, which also updates the native menu.
 */
export function PreferencesMenu(): React.JSX.Element {
  const { t } = useTranslation();
  const { data: preferences } = usePreferences();
  const update = useUpdatePreferences();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("app:shell.preferences")}
          />
        }
      >
        <SunMoonIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-48"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("common:theme.label")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={preferences?.theme}>
            {THEMES.map((theme) => (
              <DropdownMenuRadioItem
                key={theme}
                value={theme}
                onClick={() => {
                  update.mutate({ theme });
                }}
              >
                {t(`common:theme.${theme}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("common:language.label")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={preferences?.language}>
            {SUPPORTED_LANGUAGES.map((language) => (
              <DropdownMenuRadioItem
                key={language}
                value={language}
                lang={language}
                onClick={() => {
                  update.mutate({ language });
                }}
              >
                {t(`common:language.${language}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
