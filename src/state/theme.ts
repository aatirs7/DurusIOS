import { create } from "zustand";
import { persist } from "zustand/middleware";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

export type ThemeChoice = "light" | "dark" | "flower" | "system";

type ThemeState = Hydratable & {
  choice: ThemeChoice;
  setChoice: (next: ThemeChoice) => void;
  /* The corner glyph walks Flower, Dark, Light and round to Flower again
     (owner, 14 Dec). System stays in Settings; from System the walk starts
     at whichever of light or dark it resolved to. */
  toggle: (current: "light" | "dark" | "flower") => void;
};

/* The one order the corner glyph walks: flower, then dark, then light (owner, 14 Dec: flower straight into light looked poor). */
export function nextLook(current: "light" | "dark" | "flower"): "light" | "dark" | "flower" {
  return current === "flower" ? "dark" : current === "dark" ? "light" : "flower";
}

export const useThemeChoice = create<ThemeState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      choice: "system",
      setChoice: (choice) => set({ choice }),
      toggle: (current) => set({ choice: nextLook(current) }),
    }),
    {
      name: "durus:theme",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as ThemeState,
      onRehydrateStorage: onRehydrate<ThemeState>(),
    },
  ),
);
