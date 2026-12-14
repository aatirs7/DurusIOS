import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { AsrRule, Method, Place } from "@/prayer/times";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

/*
  Prayer time settings (owner, 14 Dec): where the phone is, which method and
  Asr reckoning, and whether the next prayer shows as a Live Activity on the
  Lock Screen. Kept on the phone only.
*/
type PrayerState = Hydratable & {
  place: Place | null;
  /* null: follow the place's country (times.ts methodFor, asrFor). */
  method: Method | null;
  asr: AsrRule | null;
  live: boolean;
  setPlace: (p: Place | null) => void;
  setMethod: (m: Method | null) => void;
  setAsr: (a: AsrRule | null) => void;
  setLive: (on: boolean) => void;
};

export const usePrayer = create<PrayerState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      place: null,
      method: null,
      asr: null,
      live: false,
      setPlace: (place) => set({ place }),
      setMethod: (method) => set({ method }),
      setAsr: (asr) => set({ asr }),
      setLive: (live) => set({ live }),
    }),
    {
      name: "durus:prayer",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as PrayerState,
      onRehydrateStorage: onRehydrate<PrayerState>(),
    },
  ),
);
