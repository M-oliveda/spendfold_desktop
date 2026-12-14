import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";

import { usePreferences, useUpdatePreferences } from "@/app/preferences.ts";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar.tsx";
import { useMenuCommands } from "@/hooks/use-menu-commands.ts";

import { AppHeader } from "./app-header.tsx";
import { AppSidebar } from "./app-sidebar.tsx";
import { CommandPalette } from "./command-palette.tsx";

/** The id of the main content, the target of the skip link. */
export const MAIN_CONTENT_ID = "main-content";

/**
 * The layout around every signed-in screen (MASTERPLAN 4.6): sidebar,
 * header, command palette and the screen itself. The sidebar's state is an
 * app-wide preference, so it survives restarts.
 */
export function AppShell(): React.JSX.Element {
  const { t } = useTranslation();
  const { data: preferences } = usePreferences();
  const { mutate } = useUpdatePreferences();
  const open = !(preferences?.sidebarCollapsed ?? false);
  const setOpen = useCallback(
    (next: boolean) => {
      mutate({ sidebarCollapsed: !next });
    },
    [mutate]
  );
  const toggleSidebar = useCallback(() => {
    setOpen(!open);
  }, [open, setOpen]);
  useMenuCommands(toggleSidebar);

  return (
    <SidebarProvider
      open={open}
      onOpenChange={setOpen}
    >
      <a
        href={`#${MAIN_CONTENT_ID}`}
        onClick={(event) => {
          // The router owns the hash, so move focus without navigating.
          event.preventDefault();
          document.getElementById(MAIN_CONTENT_ID)?.focus();
        }}
        className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm ring-3 ring-ring/50 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t("app:shell.skipToContent")}
      </a>
      <AppSidebar />
      <SidebarInset>
        <AppHeader />
        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
          className="flex flex-1 flex-col p-6 outline-none"
        >
          <Outlet />
        </main>
      </SidebarInset>
      <CommandPalette />
    </SidebarProvider>
  );
}
