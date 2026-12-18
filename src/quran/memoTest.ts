import type { Mark } from "@/recite/marks";

import { SURAHS } from "./tanzil";
import { normalizeArabic } from "./search";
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
/*
  Al-Faatiha's first ayah is the basmala: always shown, never tested (owner,
  15 Dec), and marked with the ayah after it.
*/
export const FREE_BASMALA = 1;

export function testParts(surah: number, from: number, to: number, passed: ReadonlySet<number>): TestPart[] {
  const x = SURAHS[surah - 1];
  const out: TestPart[] = [];
  let a = Math.max(surah === FREE_BASMALA ? 2 : 1, from);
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
  Partial credit (owner, 16 Dec: "if I get 6/10 ayahs it should say 6/10
  memorized"): when a test ends early or is stopped, each ayah said through
  to its last word with no slip in it, no word shown and none left out
  counts. Nothing at or after a skipped passage counts, since a skip marks
  the ayahs it jumps over as heard.
*/
export function cleanAyahs(
  surah: number,
  ayahs: { n: number; words: number }[],
  heard: Record<string, number>,
  marks: Mark[],
  hints: string[],
): number[] {
  const bad = new Set<number>();
  let skipFrom = Infinity;
  for (const m of marks) {
    if (m.kind === "tajweed" || !(m.final || m.confirmed) || m.at.surah !== surah) continue;
    bad.add(m.at.ayah);
    if (m.kind === "skipped") skipFrom = Math.min(skipFrom, m.at.ayah);
  }
  for (const h of hints) {
    const [s, a] = h.split(":").map(Number);
    if (s === surah) bad.add(a);
  }
  return ayahs.filter((a) => a.n < skipFrom && !bad.has(a.n) && (heard[`${surah}:${a.n}`] ?? 0) >= a.words).map((a) => a.n);
}

/*
  Which surahs give partial credit (owner, 17 Dec: none for short surahs, 15
  ayahs or more gets it). Also a surah of fewer ayahs that runs past about a
  page (60 to 63, 65 and 66: 175 to 350 words; every other one is under 100).
  By the surah, never by the part being tested, since a long surah is tested
  in parts of ten ayahs.
*/
const CREDIT_AYAHS = 15;
const CREDIT_WORDS = 150;
export function givesPartialCredit(surah: number): boolean {
  const { ayahs } = SURAHS[surah - 1];
  return ayahs >= CREDIT_AYAHS || partWords({ surah, from: 1, to: ayahs }) > CREDIT_WORDS;
}

/* Marks from before the first ayah said are not slips: that is only where they chose to start. */
export function sinceStart(surah: number, heard: Record<string, number>, marks: Mark[]): Mark[] {
  let first = Infinity;
  for (const k of Object.keys(heard)) {
    const [s, a] = k.split(":").map(Number);
    if (s === surah && a < first) first = a;
  }
  return marks.filter((m) => m.at.surah === surah && m.at.ayah >= first);
}

/*
  Reciting with the page hidden counts too (owner, 17 Dec: "you're reading it
  without looking, right?"): the ayahs said through to the last word with no
  slip in them. `blind`: the ayahs that were
  hidden until said; null when the page was hidden throughout. A short surah
  still counts only as a whole (givesPartialCredit), with `known` the ayahs
  of it already memorized. `peeked`: the ayahs looked at on the way (Next
  ayah), which never count.
*/
export function revealedAyahs(surah: number, heard: Record<string, number>, marks: Mark[], blind: ReadonlySet<number> | null, known: ReadonlySet<number>, peeked?: Readonly<Record<string, true>>): number[] {
  const { start, ayahs } = SURAHS[surah - 1];
  const said = Array.from({ length: ayahs }, (_, i) => i + 1).filter((a) => (heard[`${surah}:${a}`] ?? 0) > 0);
  const bad = new Set(sinceStart(surah, heard, marks).filter((m) => m.kind !== "tajweed" && (m.final || m.confirmed)).map((m) => m.at.ayah));
  const clean = said.filter((a) => !bad.has(a) && (!blind || blind.has(a)) && !peeked?.[`${surah}:${a}`] && (heard[`${surah}:${a}`] ?? 0) >= ayahWordCount(start + a - 1));
  if (clean.length === 0 || givesPartialCredit(surah)) return clean;
  const have = new Set([...clean, ...known, ...(surah === FREE_BASMALA ? [1] : [])]);
  return have.size === ayahs ? clean : [];
}

/* "ayah 3", "ayahs 1 to 6", "ayahs 1 to 3 and 5". */
export function ayahList(ns: number[]): string {
  const runs: string[] = [];
  for (let i = 0; i < ns.length; ) {
    let j = i;
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    runs.push(i === j ? `${ns[i]}` : `${ns[i]} to ${ns[j]}`);
    i = j + 1;
  }
  const text = runs.length > 1 ? `${runs.slice(0, -1).join(", ")} and ${runs[runs.length - 1]}` : runs[0] ?? "";
  return `${ns.length === 1 ? "ayah" : "ayahs"} ${text}`;
}

/*
  Off track: reciting somewhere other than the part being tested (owner, 15
  Dec: switching to Al-Ikhlas half way was not caught). Either the engine is
  locked on a place outside the part, or it has lost the reciter while they
  are still speaking. Only counted once the part itself has been heard, so
  a basmala or ta'awwudh said first never counts. The screen waits a moment
  before calling it, and one stretch off track is one strike.
*/
type Word = { surah: number; ayah: number; word: number };

/* A word's letters without vowel marks, for telling the same words apart from different ones. */
export function wordText(w: Word): string {
  const x = SURAHS[w.surah - 1];
  if (!x || w.ayah < 1 || w.ayah > x.ayahs) return "";
  return normalizeArabic(ayahForDisplay(x.start + w.ayah - 1).split(" ")[w.word - 1] ?? "");
}

export function offTrack(
  part: TestPart,
  s: { begun: boolean; tracker: string; place: Word | null; level: number; next?: Word[] },
): boolean {
  if (!s.begun) return false;
  if (s.place) {
    if (s.place.surah === part.surah && s.place.ayah >= part.from && s.place.ayah <= part.to) return false;
    /*
      The same words said in their right place can lock onto another copy of
      them (Al-Faatiha's "ar-Rahman ar-Rahim" on the basmala, Ar-Rahman's
      refrain): if what is heard matches the words due next, it is on track.
    */
    const heard = wordText(s.place);
    if (heard && (s.next ?? []).some((w) => wordText(w) === heard)) return false;
    return true;
  }
  return s.tracker === "lost" && s.level > 0.05;
}

/*
  What the test shows. Between the last word and its result the microphone
  closes and the engine settles what it was unsure of, which takes a moment:
  the test stays as it was, listening, until the result is in (owner, 18 Dec:
  on a pass it flashed its opening card before the celebration). `closing`:
  the test is ending (said through, out of slips, stopped, or listening
  stopped by itself) and its result is on the way.
*/
export type TestResult = null | "passed" | "failed" | "stopped";
export type TestView = "intro" | "live" | "passed" | "failed" | "stopped";
export function testView(s: { result: TestResult; phase: string; closing: boolean }): TestView {
  if (s.result !== null) return s.result;
  return s.closing || s.phase === "listening" || s.phase === "starting" || s.phase === "stopping" ? "live" : "intro";
}

/* The slip count in words: what is left before the test ends. */
export function slipsLine(strikes: number, limit: number): string {
  if (strikes === 0) return limit === 1 ? "1 slip allowed" : `${limit} slips allowed`;
  if (strikes < limit) return `${strikes} ${strikes === 1 ? "slip" : "slips"}, ${limit - strikes} more allowed`;
  return "No more slips allowed: the next one ends the test";
}
