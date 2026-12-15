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

/*
  Round two (owner, 15 Dec: "fill it in more ... near the top", version 5):
  the long surahs at the top of the map, so it reads as about half the
  Quran. Al-Baqarah and Al Imran become whole.
*/
const WHOLE_2 = [8, 12, 13, 14, 19, 20, 31, 32, 48, 49, 50, 57, 62, 64];
const PARTS_2: [number, number, number][] = [
  [2, 142, 254],
  [3, 21, 200],
  [4, 1, 60],
  [4, 135, 176],
  [5, 1, 40],
  [6, 1, 73],
  [6, 151, 165],
  [7, 1, 58],
  [7, 172, 206],
  [10, 1, 40],
  [17, 1, 50],
  [23, 1, 60],
  [25, 61, 77],
  [39, 53, 75],
];
const UNDERSTOOD_2 = [12, 18, 36, 55, 56, 67];

function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

export function screenshotFill(now: number, round: 1 | 2 = 1): { events: StatusEvent[]; passed: number[] } {
  const whole = round === 1 ? WHOLE : WHOLE_2;
  const parts = round === 1 ? PARTS : PARTS_2;
  const understood = round === 1 ? UNDERSTOOD : UNDERSTOOD_2;
  const DAY = 86_400_000;
  const events: StatusEvent[] = [];
  const passed: number[] = [];
  const chunks = [...whole.map((s) => [s, 1, SURAHS[s - 1].ayahs] as [number, number, number]), ...parts];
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
  for (const s of understood) events.push({ type: "surah_status_set", at: now - 7 * DAY, surah: s, understood: true });
  events.sort((a, b) => a.at - b.at);
  return { events, passed: [...new Set(passed)].sort((a, b) => a - b) };
}
