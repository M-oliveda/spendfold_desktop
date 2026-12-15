import { create } from "zustand";

/**
 * "Hide from print" (D30): expenses left out of the next printout and its
 * totals, without deleting them (MASTERPLAN 4.8). A per-printout selection
 * held in memory only; it is cleared when the session locks (owner
 * decision, Phase 7). Printing arrives in Phase 8.
 */
export interface IPrintSelectionState {
  /** Ids of the expenses hidden from print. */
  readonly hidden: ReadonlySet<number>;
  /** Hides an expense from print, or shows it again. */
  readonly toggle: (id: number) => void;
  /** Shows every expense in print again. */
  readonly clear: () => void;
}

/** The print selection. */
export const usePrintSelectionStore = create<IPrintSelectionState>()((set) => ({
  hidden: new Set<number>(),
  toggle: (id) => {
    set(({ hidden }) => {
      const next = new Set(hidden);
      if (!next.delete(id)) {
        next.add(id);
      }
      return { hidden: next };
    });
  },
  clear: () => {
    set({ hidden: new Set<number>() });
  },
}));
