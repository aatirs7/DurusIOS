import { SURAHS, TOTAL_AYAHS } from "./tanzil";

/*
  Memorized and understood, per ayah, folded from the event log.

  Surah events set a whole range, ayah events set one ayah, and the later
  event wins where they overlap, so "mark the surah, then unmark one ayah"
  leaves exactly that one ayah unmarked.
*/

export type StatusEvent =
  | { type: "surah_status_set"; at: number; surah: number; memorized?: boolean; understood?: boolean }
  | { type: "ayah_status_set"; at: number; index: number; memorized?: boolean; understood?: boolean };

export type StatusMaps = { memorized: Uint8Array; understood: Uint8Array };

/* Every screen folds the same log: the last fold is kept and shared (it is never changed by callers). */
let lastEvents: StatusEvent[] | null = null;
let lastMaps: StatusMaps | null = null;

export function foldStatus(events: StatusEvent[]): StatusMaps {
  if (events === lastEvents && lastMaps) return lastMaps;
  lastMaps = foldEvents(events);
  lastEvents = events;
  return lastMaps;
}

function rangeOf(e: StatusEvent): [number, number] {
  return e.type === "surah_status_set" ? [SURAHS[e.surah - 1].start, SURAHS[e.surah - 1].start + SURAHS[e.surah - 1].ayahs] : [e.index, e.index + 1];
}

/*
  The log without events a later one fully covers (performance review, 16
  Dec: the log only grew, and was saved whole on every mark). An event stays
  if any ayah it sets, for either field, is not set again later. Folding the
  result gives exactly the same maps; the kept events keep their order and
  shape, so older builds read it as before.
*/
export function compactStatus(events: StatusEvent[]): StatusEvent[] {
  const order = events.map((e, i) => [e, i] as const).sort((a, b) => a[0].at - b[0].at || a[1] - b[1]);
  const coveredM = new Uint8Array(TOTAL_AYAHS);
  const coveredU = new Uint8Array(TOTAL_AYAHS);
  const keep = new Uint8Array(events.length);
  for (let k = order.length - 1; k >= 0; k--) {
    const [e, i] = order[k];
    const [from, to] = rangeOf(e);
    let used = false;
    for (let a = from; a < to && !used; a++) {
      if ((e.memorized !== undefined && !coveredM[a]) || (e.understood !== undefined && !coveredU[a])) used = true;
    }
    if (!used) continue;
    keep[i] = 1;
    if (e.memorized !== undefined) coveredM.fill(1, from, to);
    if (e.understood !== undefined) coveredU.fill(1, from, to);
  }
  const out = events.filter((_, i) => keep[i] === 1);
  return out.length === events.length ? events : out;
}

function foldEvents(events: StatusEvent[]): StatusMaps {
  const memorized = new Uint8Array(TOTAL_AYAHS);
  const understood = new Uint8Array(TOTAL_AYAHS);
  /* Stable by time; equal times keep their logged order. */
  const sorted = events.map((e, i) => [e, i] as const).sort((a, b) => a[0].at - b[0].at || a[1] - b[1]);
  for (const [e] of sorted) {
    const [from, to] = rangeOf(e);
    if (e.memorized !== undefined) memorized.fill(e.memorized ? 1 : 0, from, to);
    if (e.understood !== undefined) understood.fill(e.understood ? 1 : 0, from, to);
  }
  return { memorized, understood };
}

export function countRange(map: Uint8Array, from: number, to: number): number {
  let n = 0;
  for (let i = from; i < to; i++) n += map[i];
  return n;
}

export type Totals = {
  ayahsMemorized: number;
  surahsMemorized: number;
  ayahsUnderstood: number;
  surahsUnderstood: number;
};

export function totals(maps: StatusMaps): Totals {
  let surahsMemorized = 0;
  let surahsUnderstood = 0;
  for (const s of SURAHS) {
    if (countRange(maps.memorized, s.start, s.start + s.ayahs) === s.ayahs) surahsMemorized++;
    if (countRange(maps.understood, s.start, s.start + s.ayahs) === s.ayahs) surahsUnderstood++;
  }
  return {
    ayahsMemorized: countRange(maps.memorized, 0, TOTAL_AYAHS),
    ayahsUnderstood: countRange(maps.understood, 0, TOTAL_AYAHS),
    surahsMemorized,
    surahsUnderstood,
  };
}
