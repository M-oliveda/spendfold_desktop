import { SearchIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useAppInfo } from "@/app/use-app-info.ts";
import { Button } from "@/components/ui/button.tsx";
import { Kbd } from "@/components/ui/kbd.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import { SidebarTrigger } from "@/components/ui/sidebar.tsx";
import { formatShortcut } from "@/lib/shortcuts.ts";
import { useUiStore } from "@/stores/ui.ts";

import { AppBreadcrumbs } from "./app-breadcrumbs.tsx";
import { PreferencesMenu } from "./preferences-menu.tsx";
import { UserMenu } from "./user-menu.tsx";

/**
 * The header (MASTERPLAN 4.6): sidebar toggle, breadcrumbs, the command
 * palette button, the theme and language menu, and the account menu.
 */
export function AppHeader(): React.JSX.Element {
  const { t } = useTranslation();
  const { data: info } = useAppInfo();
  const setPaletteOpen = useUiStore((state) => state.setCommandPaletteOpen);
  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
      <SidebarTrigger
        aria-label={t("app:menu.toggleSidebar")}
        className="-ml-1"
      />
      <Separator
        orientation="vertical"
        className="mx-1 h-4 data-vertical:self-center"
      />
      <AppBreadcrumbs />
      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="outline"
          className="w-64 justify-start text-muted-foreground"
          onClick={() => {
            setPaletteOpen(true);
          }}
        >
          <SearchIcon aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">
            {t("app:shell.search")}
          </span>
          {info === undefined ? null : (
            <Kbd>{formatShortcut("k", info.platform)}</Kbd>
          )}
        </Button>
        <PreferencesMenu />
        <UserMenu />
      </div>
    </header>
  );
}
