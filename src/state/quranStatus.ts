import { create } from "zustand";
import { persist } from "zustand/middleware";

import { creditMaps, firstTimes, stillGood, type CreditMaps } from "@/quran/credit";
import { compactStatus, foldStatus, type StatusEvent } from "@/quran/status";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

/*
  What the user has memorized and understood, as an append-only event log.
  Folded into per-ayah maps by src/quran/status.ts.

  Device only for v1, kept out of SQLite for the same reason as Barakah (no
  migration, no lockstep change); the events are already shaped as rows for
  when they sync.

  `passed`: ayahs recited once from memory in the memorization test
  (src/quran/memoTest.ts). Only ever added to, so unmarking and marking
  again needs no second test. Memorized but not passed is "not yet
  confirmed" (from "Mark without a test", since removed). Marks from before the
  test were cleared (version 3), and everything again after the App Store
  screenshots (version 6).

  `passedAt`: when each was last recited from memory. Its month of credit runs
  from then (src/quran/credit.ts), so screens read the marks through
  useStatusMaps, which leaves out what has run out.

  `toConfirm`: the surahs picked in onboarding as already memorized. They
  are not marked; the Progress tab offers each one's test until it is.
*/

type Field = "memorized" | "understood";

type QuranStatusState = Hydratable & {
  events: StatusEvent[];
  passed: number[];
  passedAt: Record<number, number>;
  toConfirm: number[];
  markPassed: (indexes: number[]) => void;
  setToConfirm: (surahs: number[]) => void;
  markSurahs: (surahs: number[], memorized: boolean) => void;
  setSurah: (surah: number, field: Field, on: boolean) => void;
  setAyah: (index: number, field: Field, on: boolean) => void;
  /* Several ayahs in one go (the "fill up to here" tap), as one update. */
  setAyahs: (indexes: number[], field: Field, on: boolean) => void;
};

export const useQuranStatus = create<QuranStatusState>()(
  persist(
    (set, get) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      events: [],
      passed: [],
      passedAt: {},
      toConfirm: [],
      markPassed: (indexes) => {
        const have = new Set(get().passed);
        const add = [...new Set(indexes)].filter((i) => !have.has(i));
        if (indexes.length === 0) return;
        /* Said from memory again: its month starts over, passed before or not. */
        const at = Date.now();
        const passedAt = { ...get().passedAt };
        for (const i of indexes) passedAt[i] = at;
        set({ passedAt, ...(add.length > 0 ? { passed: [...get().passed, ...add].sort((a, b) => a - b) } : {}) });
      },
      setToConfirm: (surahs) => set({ toConfirm: [...new Set(surahs)].sort((a, b) => a - b) }),
      markSurahs: (surahs, memorized) => {
        const at = Date.now();
        set({
          events: compactStatus([...get().events, ...surahs.map((surah) => ({ type: "surah_status_set" as const, at, surah, memorized }))]),
        });
      },
      setSurah: (surah, field, on) =>
        set({ events: compactStatus([...get().events, { type: "surah_status_set", at: Date.now(), surah, [field]: on }]) }),
      setAyah: (index, field, on) =>
        set({ events: compactStatus([...get().events, { type: "ayah_status_set", at: Date.now(), index, [field]: on }]) }),
      setAyahs: (indexes, field, on) => {
        if (indexes.length === 0) return;
        /* Already so (a test reopened over passed ayahs): nothing to add. */
        const now = foldStatus(get().events)[field];
        if (indexes.every((i) => (now[i] === 1) === on)) return;
        const at = Date.now();
        set({ events: compactStatus([...get().events, ...indexes.map((index) => ({ type: "ayah_status_set" as const, at, index, [field]: on }))]) });
      },
    }),
    {
      name: "durus:quran-status",
      version: 7,
      /*
        Marks are never cleared by an update. Versions 3 and 6 once cleared
        everything for the owner's own resets (15 Dec), but the App Store
        build (20) saves version 1: on a new install the first launch runs
        that build's code, the update arrives, and the next launch cleared
        whatever had been marked (owner, 16 Dec: a TestFlight install lost a
        session of marking). Version 7 keeps whatever is saved, from any version.
      */
      migrate: (persisted) => (persisted ?? {}) as QuranStatusState,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as QuranStatusState,
      onRehydrateStorage: onRehydrate<QuranStatusState>(),
    },
  ),
);

/* The marks as they stand today (src/quran/credit.ts). */
export function useStatusMaps(): CreditMaps {
  const events = useQuranStatus((st) => st.events);
  const passedAt = useQuranStatus((st) => st.passedAt) ?? NONE;
  return creditMaps(events, passedAt);
}
const NONE: Record<number, number> = {};
export function statusNow(): CreditMaps {
  const st = useQuranStatus.getState();
  return creditMaps(st.events, st.passedAt ?? NONE);
}
/* Ayahs that can be marked without reciting them now. */
export function passedAndGood(): Set<number> {
  const st = useQuranStatus.getState();
  return stillGood(st.passed, st.passedAt ?? NONE);
}

/* Marks without a time (made before the month rule, or restored from an older backup) start their month. */
export function startMonths(): void {
  const st = useQuranStatus.getState();
  const add = firstTimes(foldStatus(st.events).memorized, st.passedAt ?? NONE);
  if (Object.keys(add).length > 0) useQuranStatus.setState({ passedAt: { ...st.passedAt, ...add } });
}
useQuranStatus.persist.onFinishHydration(startMonths);
