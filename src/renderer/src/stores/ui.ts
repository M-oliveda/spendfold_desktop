import { create } from "zustand";

/** UI-only state of the shell (MASTERPLAN 5: Zustand under stores/). */
export interface IUiState {
  readonly commandPaletteOpen: boolean;
  readonly setCommandPaletteOpen: (open: boolean) => void;
}

/** The shell's UI state. */
export const useUiStore = create<IUiState>()((set) => ({
  commandPaletteOpen: false,
  setCommandPaletteOpen: (open) => {
    set({ commandPaletteOpen: open });
  },
}));
