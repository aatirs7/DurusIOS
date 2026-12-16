import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { StatusEvent } from "@/quran/status";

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

  `toConfirm`: the surahs picked in onboarding as already memorized. They
  are not marked; the Progress tab offers each one's test until it is.
*/

type Field = "memorized" | "understood";

type QuranStatusState = Hydratable & {
  events: StatusEvent[];
  passed: number[];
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
      toConfirm: [],
      markPassed: (indexes) => {
        const have = new Set(get().passed);
        const add = [...new Set(indexes)].filter((i) => !have.has(i));
        if (add.length > 0) set({ passed: [...get().passed, ...add].sort((a, b) => a - b) });
      },
      setToConfirm: (surahs) => set({ toConfirm: [...new Set(surahs)].sort((a, b) => a - b) }),
      markSurahs: (surahs, memorized) => {
        const at = Date.now();
        set({
          events: [...get().events, ...surahs.map((surah) => ({ type: "surah_status_set" as const, at, surah, memorized }))],
        });
      },
      setSurah: (surah, field, on) =>
        set({ events: [...get().events, { type: "surah_status_set", at: Date.now(), surah, [field]: on }] }),
      setAyah: (index, field, on) =>
        set({ events: [...get().events, { type: "ayah_status_set", at: Date.now(), index, [field]: on }] }),
      setAyahs: (indexes, field, on) => {
        if (indexes.length === 0) return;
        const at = Date.now();
        set({ events: [...get().events, ...indexes.map((index) => ({ type: "ayah_status_set" as const, at, index, [field]: on }))] });
      },
    }),
    {
      name: "durus:quran-status",
      version: 6,
      /*
        Version 3 (owner, 15 Dec: "I'm the only user, reset my marks"): marks
        made before the memorization test are cleared once.
        Version 6 (owner, 15 Dec: "reset my progress"): everything cleared once
        more, taking away the screenshot fill that versions 4 and 5 added.
      */
      migrate: (persisted, from) => {
        const p = (persisted ?? {}) as Partial<QuranStatusState>;
        if (from < 6) return { ...p, events: [], passed: [], toConfirm: [] } as QuranStatusState;
        return p as QuranStatusState;
      },
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as QuranStatusState,
      onRehydrateStorage: onRehydrate<QuranStatusState>(),
    },
  ),
);
