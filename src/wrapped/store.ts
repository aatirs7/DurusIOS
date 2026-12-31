import { create } from "zustand";
import { persist } from "zustand/middleware";

import { useExtras } from "@/state/extras";
import { jsonStorage, onRehydrate, type Hydratable } from "@/state/storage";

/* What the wrapped keeps, on this phone only: that it has come, and what was picked in it. */
export type FlowerKey = "hope" | "patience" | "gratitude" | "peace";
type WrappedState = Hydratable & {
  seen: boolean;
  flower: FlowerKey | null;
  wishes: string[];
};

export const useWrapped = create<WrappedState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      seen: false,
      flower: null,
      wishes: [],
    }),
    {
      name: "durus:wrapped",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as WrappedState,
      onRehydrateStorage: onRehydrate<WrappedState>(),
    },
  ),
);

/* The directions there are (owner, 30 Dec: to pick from). "garden" is the first one, and what comes by itself until another is chosen. */
export type WrappedStyle = "garden" | "tiles" | "town" | "water";
/* The five new ones (owner, 31 Dec: "completely new ones", on their phone only). */
export type LookName = "paper" | "silk" | "marble" | "glass" | "glow";
/* `light`: a preview with next to no numbers, as someone who hardly used Durus would see it. */
export const useWrappedOpen = create<{ open: boolean; style?: WrappedStyle; light?: boolean }>(() => ({ open: false }));
/* A new look, opened from its preview, and whose story it tells: this phone's, someone's who hardly used Durus, or a full example. */
export type Whose = "mine" | "light" | "full";
export const useLookOpen = create<{ look: LookName | null; whose: Whose }>(() => ({ look: null, whose: "mine" }));
/* Who may see the new looks before one is picked: the owner's account, which the server knows, or a test build. */
export const useMayPreview = () => useExtras((s) => s.gift?.role === "giver") || process.env.EXPO_PUBLIC_WRAPPED_PREVIEW === "1";

/*
  Off until the owner has seen it and said yes. While it is off nobody gets it,
  whatever the date; the developer row in Settings still opens it. Turning it
  on has to reach phones before the first of January anywhere, which is 10:00
  UTC on 31 December. An object, so a test can turn it on.
*/
export const wrappedGate = { live: false };
