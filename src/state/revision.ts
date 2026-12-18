import { create } from "zustand";
import { persist } from "zustand/middleware";

import { SURAHS } from "@/quran/tanzil";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

/*
  Revising memorized passages by reciting them. Each passage remembers when
  it was last recited and how many times in a row it went well; that spaces
  the next one out (1, 3, 7, 14, then 30 days). "Needs work" brings it back
  tomorrow. The learner says how it went: the engine's marks are hints, not
  the grade.

  Device only, like the hifz marks it builds on (src/state/quranStatus.ts).
*/

type Entry = { last: number; streak: number };

type RevisionState = Hydratable & {
  log: Record<string, Entry>;
  record: (key: string, good: boolean) => void;
};

const DAY = 86_400_000;
const GAPS = [1, 3, 7, 14, 30];

export const useRevision = create<RevisionState>()(
  persist(
    (set, get) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      log: {},
      record: (key, good) => {
        const prev = get().log[key];
        set({ log: { ...get().log, [key]: { last: Date.now(), streak: good ? (prev?.streak ?? 0) + 1 : 0 } } });
      },
    }),
    {
      name: "durus:revision",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as RevisionState,
      onRehydrateStorage: onRehydrate<RevisionState>(),
    },
  ),
);

export type RevisePassage = { key: string; surah: number; from: number; to: number; due: number; last: number | null };

export const passageKey = (surah: number, from: number, to: number) => `${surah}:${from}-${to}`;

/* When a passage is next due; never recited means now. */
export function dueAt(e: Entry | undefined): number {
  if (!e) return 0;
  return e.last + (e.streak === 0 ? 1 : GAPS[Math.min(e.streak, GAPS.length) - 1]) * DAY;
}

type Span = { from: number; to: number; e: Entry };

function spansOf(log: Record<string, Entry>): Map<number, Span[]> {
  const out = new Map<number, Span[]>();
  for (const key of Object.keys(log)) {
    const m = /^(\d+):(\d+)-(\d+)$/.exec(key);
    if (!m) continue;
    const n = Number(m[1]);
    const list = out.get(n) ?? [];
    list.push({ from: Number(m[2]), to: Number(m[3]), e: log[key] });
    out.set(n, list);
  }
  return out;
}

/*
  Recitations that between them took in every ayah of this passage count for
  it: the least recent of them is when the passage was last gone over. The
  memorize test recites a surah in its own pieces, which are not always the
  pieces it is revised in, and what was recited a minute ago is not "never".
*/
function covering(spans: Span[] | undefined, from: number, to: number): Entry | undefined {
  if (!spans) return undefined;
  let oldest: Entry | undefined;
  for (let a = from; a <= to; a++) {
    let best: Entry | undefined;
    for (const sp of spans) if (sp.from <= a && sp.to >= a && (!best || sp.e.last > best.last)) best = sp.e;
    if (!best) return undefined;
    if (!oldest || best.last < oldest.last) oldest = best;
  }
  return oldest;
}

/*
  The memorized ayahs as passages to revise: each unbroken run of memorized
  ayahs in a surah, cut into even pieces of at most ten. Most due first.
*/
export function revisePassages(memorized: Uint8Array, log: Record<string, Entry>): RevisePassage[] {
  const out: RevisePassage[] = [];
  const spans = spansOf(log);
  for (const x of SURAHS) {
    let a = 1;
    while (a <= x.ayahs) {
      if (memorized[x.start + a - 1] !== 1) {
        a++;
        continue;
      }
      let b = a;
      while (b < x.ayahs && memorized[x.start + b] === 1) b++;
      const len = b - a + 1;
      const pieces = Math.ceil(len / 10);
      const size = Math.ceil(len / pieces);
      for (let from = a; from <= b; from += size) {
        const to = Math.min(b, from + size - 1);
        const key = passageKey(x.n, from, to);
        const e = log[key] ?? covering(spans.get(x.n), from, to);
        out.push({ key, surah: x.n, from, to, due: dueAt(e), last: e?.last ?? null });
      }
      a = b + 1;
    }
  }
  return out.sort((p, q) => p.due - q.due || p.surah - q.surah || p.from - q.from);
}

/*
  The passage to practise from one ayah in the reader: the memorized run it
  sits in (up to ten ayahs from it), or the next five ayahs.
*/
export function passageFrom(surah: number, ayah: number, memorized: Uint8Array): { from: number; to: number } {
  const x = SURAHS[surah - 1];
  if (memorized[x.start + ayah - 1] === 1) {
    let to = ayah;
    while (to < x.ayahs && to - ayah < 9 && memorized[x.start + to] === 1) to++;
    return { from: ayah, to };
  }
  return { from: ayah, to: Math.min(x.ayahs, ayah + 4) };
}
