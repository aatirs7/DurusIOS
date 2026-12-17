import { create } from "zustand";
import { persist } from "zustand/middleware";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

/*
  Time with the Quran, in seconds per local day: reading, listening and
  reciting (owner, 17 Dec, for the Week page). Counted by
  src/lib/timeSpent.ts from the day this arrived (`since`); never guessed for
  the days before. Device only, kept 60 days, cleared with the account.
*/
export type Spent = { read: number; listen: number; recite: number };
export type SpentOn = keyof Spent;

type TimeState = Hydratable & {
  days: Record<string, Spent>;
  since: string | null;
  add: (day: string, kind: SpentOn, seconds: number) => void;
};

export const useTimeSpent = create<TimeState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      days: {},
      since: null,
      add: (day, kind, seconds) =>
        set((st) => {
          const now = st.days[day] ?? { read: 0, listen: 0, recite: 0 };
          const next = { ...st.days, [day]: { ...now, [kind]: now[kind] + seconds } };
          const keep = Object.keys(next).sort().slice(-60);
          return { days: Object.fromEntries(keep.map((k) => [k, next[k]])), since: st.since ?? day };
        }),
    }),
    {
      name: "durus:time",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as TimeState,
      onRehydrateStorage: onRehydrate<TimeState>(),
    },
  ),
);
