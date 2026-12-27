import { create } from "zustand";
import { persist } from "zustand/middleware";

import { isPrivateKey, type PrivateKey, type SchemeKey } from "@/theme/tokens";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

export type ThemeChoice = "light" | "dark" | "flower" | "system";

type ThemeState = Hydratable & {
  choice: ThemeChoice;
  /*
    A private look worn over the choice (owner, 17 Dec). Kept apart from
    `choice`, which stays a value every build understands; a look that is no
    longer unlocked is simply not worn (src/theme/useTheme.ts).
  */
  privateLook?: PrivateKey | null;
  setPrivateLook: (look: PrivateKey | null) => void;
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

/*
  The corner glyph's walk when private looks are unlocked: the usual three,
  then each private look, then round again. With none unlocked it is exactly
  nextLook.
*/
export function nextStop(current: SchemeKey, unlocked: readonly PrivateKey[]): SchemeKey {
  if (unlocked.length === 0) return isPrivateKey(current) ? "flower" : nextLook(current);
  if (isPrivateKey(current)) {
    const i = unlocked.indexOf(current);
    return i >= 0 && i < unlocked.length - 1 ? unlocked[i + 1] : "flower";
  }
  return current === "light" ? unlocked[0] : nextLook(current);
}

export const useThemeChoice = create<ThemeState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      choice: "system",
      privateLook: null,
      /* Under a private look the choice is its nearest plain one, so losing the unlock lands somewhere sensible. */
      setPrivateLook: (privateLook) => set(privateLook ? { privateLook, choice: privateLook === "moonlit" ? "dark" : "flower" } : { privateLook: null }),
      setChoice: (choice) => set({ choice, privateLook: null }),
      toggle: (current) => set({ choice: nextLook(current), privateLook: null }),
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
