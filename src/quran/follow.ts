import { SURAHS } from "./tanzil";

/*
  The English lit along with the recitation (owner, 17 Dec: "the translation
  to follow along live and highlighting just like the Arabic"). No one
  publishes which English words answer which Arabic word, so it was worked
  out for every ayah of the six translations by a statistical word aligner
  over all of them and Quran Foundation's word meanings (the method is in
  docs/follow-along.md).

  assets/quran/follow-<translation>.json holds only numbers, none of the
  translation's text: per ayah, one character for each English word, the step
  from the Arabic word the last one belonged to (78, "N", is no step). If
  Quran Foundation changes an ayah's wording, its count no longer fits and
  that ayah simply is not lit.
*/
type File = { ayahs: string[] };
const FILES: Readonly<Record<number, () => File>> = {
  19: () => require("../../assets/quran/follow-19.json") as File,
  20: () => require("../../assets/quran/follow-20.json") as File,
  22: () => require("../../assets/quran/follow-22.json") as File,
  84: () => require("../../assets/quran/follow-84.json") as File,
  85: () => require("../../assets/quran/follow-85.json") as File,
  203: () => require("../../assets/quran/follow-203.json") as File,
};

export const englishWords = (text: string): string[] => text.match(/\S+/g) ?? [];

/* The Arabic word (from 1) each English word of an ayah belongs to; null when it is not known, or the text is no longer the one worked from. */
export function followOf(translationId: number, surah: number, ayah: number, count: number): number[] | null {
  const steps = FILES[translationId]?.().ayahs[SURAHS[surah - 1].start + ayah - 1];
  if (!steps || steps.length !== count) return null;
  let at = 0;
  return Array.from(steps, (c) => (at += c.charCodeAt(0) - 78) + 1);
}

/*
  Which English words are lit for an Arabic word: its own, and up to three
  between them (owner, 17 Dec: "and [spend] out of what" lit with a hole in
  it). Further apart than that they are two places, and what is between
  belongs to other words.
*/
const HOLE = 3;
export function litWords(follow: number[], on: number): Set<number> {
  const out = new Set<number>();
  let last = -1;
  follow.forEach((w, i) => {
    if (w !== on) return;
    if (last >= 0 && i - last - 1 <= HOLE) for (let k = last + 1; k < i; k++) out.add(k);
    out.add(i);
    last = i;
  });
  return out;
}

/* The Arabic word whose English is lit while `word` is said: itself, or the one before it when it has no English of its own (a particle the translation folds in). */
export function litFor(follow: number[], word: number): number {
  let best = 0;
  for (const w of follow) if (w <= word && w > best) best = w;
  return best || Math.min(...follow);
}
