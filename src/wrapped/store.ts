import { create } from "zustand";
import { persist } from "zustand/middleware";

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

/* Open now: the person's own year, or (developer rows) one with nothing in it. */
export const useWrappedOpen = create<{ open: "mine" | "light" | null }>(() => ({ open: null }));

/*
  Off until the owner has seen it and said yes. While it is off nobody gets it,
  whatever the date; the developer rows in Settings still open it. Turning it
  on has to reach phones before the first of January anywhere, which is 10:00
  UTC on 31 December. An object, so a test can turn it on.
*/
export const wrappedGate = { live: false };
