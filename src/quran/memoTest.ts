import type { Mark } from "@/recite/marks";

import { SURAHS } from "./tanzil";
import { ayahForDisplay } from "./text";

/*
  The memorization test (owner, 15 Dec): marking ayahs memorized asks for
  them recited once from memory, words hidden. Passing is kept per ayah for
  good (useQuranStatus `passed`), so unmarking and marking again needs no
  second test. Pure rules here; the screen is src/app/memorize-test.tsx.
*/

export type TestPart = { surah: number; from: number; to: number };

/* Words in one ayah as the reciter screens show it. */
export function ayahWordCount(index: number): number {
  return ayahForDisplay(index).split(" ").filter(Boolean).length;
}

export function partWords(p: TestPart): number {
  const start = SURAHS[p.surah - 1].start;
  let n = 0;
  for (let a = p.from; a <= p.to; a++) n += ayahWordCount(start + a - 1);
  return n;
}

/*
  Uncorrected slips allowed in one test, by its length in words (owner, 15
  Dec: a little looser for longer). The next one ends the test.
*/
export function strikeLimit(words: number): number {
  if (words <= 50) return 1;
  if (words <= 150) return 2;
  if (words <= 300) return 3;
  return 4;
}

/* Up to about Al-Mulk is one sitting; longer is tested in parts. */
const ONE_SITTING_WORDS = 350;
const PART_AYAHS = 10;
const PART_WORDS = 300;

/*
  What still needs testing in ayahs from..to of a surah: the ayahs not yet
  passed, as unbroken runs, each one test, or cut into even parts of at most
  ten ayahs (and about 300 words) when it is long.
*/
export function testParts(surah: number, from: number, to: number, passed: ReadonlySet<number>): TestPart[] {
  const x = SURAHS[surah - 1];
  const out: TestPart[] = [];
  let a = Math.max(1, from);
  const last = Math.min(x.ayahs, to);
  while (a <= last) {
    if (passed.has(x.start + a - 1)) {
      a++;
      continue;
    }
    let b = a;
    while (b < last && !passed.has(x.start + b)) b++;
    const run: TestPart = { surah, from: a, to: b };
    const words = partWords(run);
    if (words <= ONE_SITTING_WORDS) out.push(run);
    else {
      const len = b - a + 1;
      const pieces = Math.max(Math.ceil(len / PART_AYAHS), Math.ceil(words / PART_WORDS));
      const size = Math.max(1, Math.ceil(len / pieces));
      for (let f = a; f <= b; f += size) out.push({ surah, from: f, to: Math.min(b, f + size - 1) });
    }
    a = b + 1;
  }
  return out;
}

const wordKey = (w: { surah: number; ayah: number; word: number }) => `${w.surah}:${w.ayah}:${w.word}`;

/*
  Strikes so far: memorization slips the checker has settled as mistakes
  (a slip the reciter corrects is taken back and never counts), plus each
  word shown with "Show next word". Tajweed notes never count. A word still
  owed (left out, not yet settled) counts once the recitation is over.
  One word counts once. Skipping a passage ends the test on its own.
*/
export function countStrikes(marks: Mark[], hints: string[], over: boolean): { strikes: number; skipped: boolean } {
  const words = new Set(hints);
  let skipped = false;
  for (const m of marks) {
    if (m.kind === "tajweed") continue;
    if (!(m.final || (over && m.confirmed))) continue;
    if (m.kind === "skipped") skipped = true;
    words.add(wordKey(m.at));
  }
  return { strikes: words.size, skipped };
}

export function failed(s: { strikes: number; skipped: boolean }, limit: number): boolean {
  return s.skipped || s.strikes > limit;
}

export { wordKey };

/*
  Off track: reciting somewhere other than the part being tested (owner, 15
  Dec: switching to Al-Ikhlas half way was not caught). Either the engine is
  locked on a place outside the part, or it has lost the reciter while they
  are still speaking. Only counted once the part itself has been heard, so
  a basmala or ta'awwudh said first never counts. The screen waits a moment
  before calling it, and one stretch off track is one strike.
*/
export function offTrack(
  part: TestPart,
  s: { begun: boolean; tracker: string; place: { surah: number; ayah: number } | null; level: number },
): boolean {
  if (!s.begun) return false;
  if (s.place) return !(s.place.surah === part.surah && s.place.ayah >= part.from && s.place.ayah <= part.to);
  return s.tracker === "lost" && s.level > 0.05;
}
