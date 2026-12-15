import type { StatusEvent } from "@/quran/status";
import { SURAHS } from "@/quran/tanzil";

/*
  A one-time fill of the owner's Progress map for the App Store screenshots
  (owner, 15 Dec: "fill my wall of ayas up a good amount, spread out some in
  chunks so it looks like a well versed user"). Applied once by the
  quran-status migration to version 4, only on a phone that already had
  marks stored (the owner is the only user), so a fresh install starts empty.

  About a quarter of the Quran: Juz 29 and 30 whole, Al-Fatiha, Al-Kahf,
  Ya-Sin, Ar-Rahman, Al-Waqi'ah, the first juz of Al-Baqarah and its last
  ayahs, the opening of Al Imran, the Light verse and the end of Al-Hashr.
  Juz Amma and Al-Fatiha are also marked understood. The marks are spread
  over the last eight weeks, so the history reads like steady work.
*/

const WHOLE = [1, 18, 36, 55, 56, ...range(67, 114)];
const PARTS: [number, number, number][] = [
  [2, 1, 141],
  [2, 255, 286],
  [3, 1, 20],
  [24, 35, 40],
  [59, 18, 24],
];
const UNDERSTOOD = [1, ...range(78, 114)];

function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

export function screenshotFill(now: number): { events: StatusEvent[]; passed: number[] } {
  const DAY = 86_400_000;
  const events: StatusEvent[] = [];
  const passed: number[] = [];
  const chunks = [...WHOLE.map((s) => [s, 1, SURAHS[s - 1].ayahs] as [number, number, number]), ...PARTS];
  /* Oldest first: Juz Amma long ago, the longer surahs more recently. */
  chunks.sort((x, y) => (y[0] >= 67 ? 1 : 0) - (x[0] >= 67 ? 1 : 0) || y[0] - x[0]);
  chunks.forEach(([surah, from, to], k) => {
    const at = now - Math.round(((chunks.length - k) / chunks.length) * 56 * DAY) - 3_600_000;
    const start = SURAHS[surah - 1].start;
    if (from === 1 && to === SURAHS[surah - 1].ayahs) {
      events.push({ type: "surah_status_set", at, surah, memorized: true });
    } else {
      for (let a = from; a <= to; a++) events.push({ type: "ayah_status_set", at, index: start + a - 1, memorized: true });
    }
    for (let a = from; a <= to; a++) passed.push(start + a - 1);
  });
  for (const s of UNDERSTOOD) events.push({ type: "surah_status_set", at: now - 7 * DAY, surah: s, understood: true });
  events.sort((a, b) => a.at - b.at);
  return { events, passed: [...new Set(passed)].sort((a, b) => a - b) };
}
