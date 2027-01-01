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

/*
  The versions there are, for the owner to pick from. Each has its own content
  and its own way of being played with (owner, 31 Dec: "different content in
  each version"). "garden" is the first one ever, and what comes by itself
  until another is chosen; the last three are the ones shown beside it then.
*/
export type WrappedStyle = "garden" | "guess" | "road" | "kind" | "doors" | "tiles" | "town" | "water";
/* Whose story a preview tells: this phone's, someone's who hardly used Durus, or a full example. */
export type Whose = "mine" | "light" | "full";
export const useWrappedOpen = create<{ open: boolean; style?: WrappedStyle; whose?: Whose }>(() => ({ open: false }));
/* Who may see the new looks before one is picked: the owner's account, which the server knows, or a test build. */
export const useMayPreview = () => useExtras((s) => s.gift?.role === "giver") || process.env.EXPO_PUBLIC_WRAPPED_PREVIEW === "1";

/*
  Off until the owner has seen it and said yes. While it is off nobody gets it,
  whatever the date; the developer row in Settings still opens it. Turning it
  on has to reach phones before the first of January anywhere, which is 10:00
  UTC on 31 December. An object, so a test can turn it on.
*/
export const wrappedGate = { live: false };
