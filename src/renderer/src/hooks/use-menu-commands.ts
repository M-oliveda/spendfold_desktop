import { useEffect } from "react";
import { useNavigate } from "react-router";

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
        }
      }),
    [navigate, setCommandPaletteOpen, requestNewExpense, toggleSidebar]
  );
}
