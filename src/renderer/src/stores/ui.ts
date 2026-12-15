import { create } from "zustand";

/** UI-only state of the shell (MASTERPLAN 5: Zustand under stores/). */
export interface IUiState {
  readonly commandPaletteOpen: boolean;
  readonly setCommandPaletteOpen: (open: boolean) => void;
  /**
   * Set by "New expense" (the native menu or the palette); the Expenses
   * screen opens its side sheet and clears it.
   */
  readonly newExpenseRequested: boolean;
  readonly requestNewExpense: () => void;
  readonly clearNewExpenseRequest: () => void;
  /**
   * Opens the print options of the screen shown, when it can print
   * (Expenses, Reports): File → Print… and the palette call it.
   */
  readonly printHandler: (() => void) | undefined;
  readonly setPrintHandler: (handler: (() => void) | undefined) => void;
}

/** The shell's UI state. */
export const useUiStore = create<IUiState>()((set) => ({
  commandPaletteOpen: false,
  setCommandPaletteOpen: (open) => {
    set({ commandPaletteOpen: open });
  },
  newExpenseRequested: false,
  requestNewExpense: () => {
    set({ newExpenseRequested: true });
  },
  clearNewExpenseRequest: () => {
    set({ newExpenseRequested: false });
  },
  printHandler: undefined,
  setPrintHandler: (handler) => {
    set({ printHandler: handler });
  },
}));
