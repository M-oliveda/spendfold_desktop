import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { showToast } from "@/components/ui/toast.tsx";
import { useUiStore } from "@/stores/ui.ts";
import { navRoute } from "@shared/navigation.ts";

/**
 * Runs the native menu's commands in the page (`menu:command`). The menu
 * owns the keyboard shortcuts, so ⌘K / Ctrl+K and ⌘B / Ctrl+B arrive here.
 *
 * @param toggleSidebar - Collapses or expands the sidebar.
 */
export function useMenuCommands(toggleSidebar: () => void): void {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const setCommandPaletteOpen = useUiStore(
    (state) => state.setCommandPaletteOpen
  );
  const requestNewExpense = useUiStore((state) => state.requestNewExpense);

  useEffect(
    () =>
      window.spendfold.on.menuCommand((payload) => {
        switch (payload.command) {
          case "openCommandPalette":
            setCommandPaletteOpen(true);
            break;
          case "toggleSidebar":
            toggleSidebar();
            break;
          case "newExpense":
            requestNewExpense();
            void navigate(navRoute("expenses").path);
            break;
          case "navigate":
            void navigate(navRoute(payload.route).path);
            break;
          case "openHelp":
            // The session gate opens help, signed in or not.
            break;
          case "print": {
            // Read at call time: the screen shown registers its handler.
            const print = useUiStore.getState().printHandler;
            if (print === undefined) {
              showToast({ type: "info", title: t("app:print.nothing") });
            } else {
              print();
            }
            break;
          }
        }
      }),
    [navigate, setCommandPaletteOpen, requestNewExpense, toggleSidebar, t]
  );
}
