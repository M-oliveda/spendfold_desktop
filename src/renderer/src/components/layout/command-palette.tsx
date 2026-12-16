import {
  LanguagesIcon,
  LockIcon,
  PanelLeftIcon,
  PlusIcon,
  PrinterIcon,
  SunMoonIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { useUpdatePreferences } from "@/app/preferences.ts";
import { useAppInfo } from "@/app/use-app-info.ts";
import { CommandDialog } from "@/components/ui/command.tsx";
import { useSidebar } from "@/components/ui/sidebar.tsx";
import { useLock, useSessionUser } from "@/features/auth/hooks.ts";
import { useUiStore } from "@/stores/ui.ts";
import { SUPPORTED_LANGUAGES } from "@shared/i18n/config.ts";
import { navLabelKey, navRoute, visibleRoutes } from "@shared/navigation.ts";
import { hasRole } from "@shared/roles.ts";
import { THEMES } from "@shared/schemas/preferences.ts";
import { shortcutLabel } from "@shared/shortcuts.ts";

import { NAV_ICONS } from "./nav-icons.ts";

import type { ICommandGroup } from "@/components/ui/command.tsx";

/**
 * The command palette (MASTERPLAN 4.6, ⌘K / Ctrl+K from the native menu):
 * go to a screen, toggle the sidebar, lock, switch theme or language.
 */
export function CommandPalette(): React.JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toggleSidebar } = useSidebar();
  const update = useUpdatePreferences();
  const { data: info } = useAppInfo();
  const open = useUiStore((state) => state.commandPaletteOpen);
  const setOpen = useUiStore((state) => state.setCommandPaletteOpen);
  const user = useSessionUser();
  const lock = useLock();
  const requestNewExpense = useUiStore((state) => state.requestNewExpense);
  const printHandler = useUiStore((state) => state.printHandler);
  const canEdit = user !== undefined && hasRole(user.role, "EDITOR");

  const groups: ICommandGroup[] = [
    {
      value: t("app:palette.groups.go"),
      items: visibleRoutes(user?.role).map((route) => {
        const Icon = NAV_ICONS[route.id];
        return {
          value: `go-${route.id}`,
          label: t(`common:${navLabelKey(route.id)}`),
          icon: <Icon aria-hidden="true" />,
          onSelect: () => {
            void navigate(route.path);
          },
        };
      }),
    },
    ...(canEdit
      ? [
          {
            value: t("app:palette.groups.create"),
            items: [
              {
                value: "new-expense",
                label: t("app:expenses.create.action"),
                icon: <PlusIcon aria-hidden="true" />,
                ...(info === undefined
                  ? {}
                  : { shortcut: shortcutLabel("newExpense", info.platform) }),
                onSelect: () => {
                  requestNewExpense();
                  void navigate(navRoute("expenses").path);
                },
              },
            ],
          },
        ]
      : []),
    {
      value: t("app:palette.groups.view"),
      items: [
        // Only on a screen that prints (Expenses, Reports).
        ...(printHandler === undefined
          ? []
          : [
              {
                value: "print",
                label: t("app:print.print"),
                icon: <PrinterIcon aria-hidden="true" />,
                ...(info === undefined
                  ? {}
                  : { shortcut: shortcutLabel("print", info.platform) }),
                onSelect: printHandler,
              },
            ]),
        {
          value: "toggle-sidebar",
          label: t("app:menu.toggleSidebar"),
          icon: <PanelLeftIcon aria-hidden="true" />,
          ...(info === undefined
            ? {}
            : { shortcut: shortcutLabel("toggleSidebar", info.platform) }),
          onSelect: toggleSidebar,
        },
        {
          value: "lock",
          label: t("app:menu.lock"),
          icon: <LockIcon aria-hidden="true" />,
          ...(info === undefined
            ? {}
            : { shortcut: shortcutLabel("lock", info.platform) }),
          onSelect: () => {
            lock.mutate();
          },
        },
      ],
    },
    {
      value: t("common:theme.label"),
      items: THEMES.map((theme) => ({
        value: `theme-${theme}`,
        label: t("app:palette.theme", {
          theme: t(`common:theme.${theme}`),
        }),
        icon: <SunMoonIcon aria-hidden="true" />,
        onSelect: () => {
          update.mutate({ theme });
        },
      })),
    },
    {
      value: t("common:language.label"),
      items: SUPPORTED_LANGUAGES.map((language) => ({
        value: `language-${language}`,
        label: t(`common:language.${language}`),
        icon: <LanguagesIcon aria-hidden="true" />,
        onSelect: () => {
          update.mutate({ language });
        },
      })),
    },
  ];

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      groups={groups}
      title={t("app:palette.title")}
      placeholder={t("app:palette.placeholder")}
      emptyText={t("app:palette.empty")}
      hint={t("app:palette.hint")}
    />
  );
}
