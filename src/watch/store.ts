import { create } from "zustand";
import { persist } from "zustand/middleware";

import { jsonStorage, onRehydrate, type Hydratable } from "@/state/storage";

/*
  When the last read place (prefs) was last moved, on the phone or on the
  watch. The later of the two wins, so both carry on from the same ayah.
*/
type WatchState = Hydratable & { readAt: number };

export const useWatchStore = create<WatchState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      readAt: 0,
    }),
    {
      name: "durus:watch",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as WatchState,
      onRehydrateStorage: onRehydrate<WatchState>(),
    },
  ),
);
