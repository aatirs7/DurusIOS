import { canShowGloss, WORDS } from "@/data/wordsContent";
import { wordsMap } from "@/data/wordsMap";
import { reciterName } from "@/quran/reciters";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, globalIndex, refOf } from "@/quran/text";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";
import { useTimeSpent } from "@/state/timeSpent";
import { useWordsKnown } from "@/state/wordsKnown";

import { myFigures } from "./collect";
import { DAYS, figuresOf, LAUNCH_DAY, YEAR, type Figures } from "./figures";

/*
  What the newer versions of the wrapped know about a person, worked out on
  the phone. Each version tells something else with it: one the road through
  the surahs, one the days, one how they read. The same rule as ever: what is
  not there is never mentioned, and no worship is counted.
*/
export type Word = { arabic: string; english: string };
/* One day of the sixteen, and what was done on it. */
export type Day = { day: string; surah: number | null; ayahs: number; minutes: number; most: "read" | "listen" | "recite"; heart: number; saved: number | null };
/* A surah they were in: on how many days, how many of its ayahs, and what they kept of it. */
export type Stop = { surah: number; days: number; ayahs: number; heart: number; saved: number | null };
export type Mine = {
  f: Figures;
  mix: { read: number; listen: number; recite: number };
  days: Day[];
  stops: Stop[];
  saved: number | null;
  reciter: string;
  words: Word[];
};
export type Raw = {
  readLog: Record<string, number[]>;
  spent: Record<string, { read: number; listen: number; recite: number }>;
  passedAt: Record<number, number>;
  bookmarkAt: Record<number, number>;
  reciter: string;
  words: Word[];
};

const two = (n: number) => String(n).padStart(2, "0");
const dayOf = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
const inYear = (day: string) => day.startsWith(`${YEAR}-`);
export const LAST_DAYS = Array.from({ length: DAYS }, (_, k) => `${YEAR}-12-${two(Number(LAUNCH_DAY.slice(8)) + k)}`);
/* An ayah that fits on a page, large. */
const FITS = 95;

export function mineOf(f: Figures, r: Raw): Mine {
  const kept = (at: Record<number, number>) =>
    Object.entries(at)
      .map(([g, ms]) => ({ g: Number(g), at: ms, day: dayOf(ms) }))
      .filter((x) => inYear(x.day))
      .sort((a, b) => b.at - a.at);
  const heart = kept(r.passedAt);
  const marks = kept(r.bookmarkAt).filter((x) => ayahForDisplay(x.g).length <= FITS);

  const stops = new Map<number, { days: Set<string>; ayahs: Set<number> }>();
  const into = (g: number, day: string) => {
    const s = refOf(g).surah;
    const x = stops.get(s) ?? { days: new Set<string>(), ayahs: new Set<number>() };
    x.days.add(day);
    x.ayahs.add(g);
    stops.set(s, x);
  };
  for (const [day, list] of Object.entries(r.readLog)) if (inYear(day)) for (const g of list) into(g, day);
  for (const x of heart) into(x.g, x.day);
  const of = (s: number) => (x: { g: number }) => refOf(x.g).surah === s;

  const mix = { read: 0, listen: 0, recite: 0 };
  for (const [day, d] of Object.entries(r.spent)) {
    if (!inYear(day)) continue;
    mix.read += d.read;
    mix.listen += d.listen;
    mix.recite += d.recite;
  }
  const days = LAST_DAYS.map((day): Day => {
    const read = new Map<number, number>();
    for (const g of new Set(r.readLog[day] ?? [])) read.set(refOf(g).surah, (read.get(refOf(g).surah) ?? 0) + 1);
    const top = [...read].sort((a, b) => b[1] - a[1])[0];
    const t = r.spent[day] ?? { read: 0, listen: 0, recite: 0 };
    const most = mostOf(t);
    return { day, surah: top ? top[0] : null, ayahs: top ? top[1] : 0, minutes: Math.floor(t[most] / 60), most, heart: heart.filter((x) => x.day === day).length, saved: marks.find((x) => x.day === day)?.g ?? null };
  });
  return {
    f,
    mix,
    days,
    stops: [...stops]
      .sort((a, b) => a[0] - b[0])
      .map(([surah, x]) => ({ surah, days: x.days.size, ayahs: x.ayahs.size, heart: heart.filter(of(surah)).length, saved: marks.find(of(surah))?.g ?? null })),
    saved: marks[0]?.g ?? null,
    reciter: r.reciter,
    words: r.words,
  };
}
export const mostOf = (t: Mine["mix"]): "read" | "listen" | "recite" => (t.listen > t.read && t.listen >= t.recite ? "listen" : t.recite > t.read ? "recite" : "read");

const byFreq = () =>
  [...WORDS.lemmas]
    .sort((a, b) => b.freq - a.freq)
    .filter((l) => canShowGloss(l.gloss))
    .map((l) => ({ id: l.cardId, arabic: l.face, english: l.gloss?.text ?? "" }))
    /* Not the little joining words, whose meaning needs a sentence. */
    .filter((w) => /^[a-z' -]{3,16}$/i.test(w.english) && !/^(the|that|those|this|these|from|with|which|who|when|then|indeed|except|upon|what|they|them|have|were|was|whom|into|like|over|not|and|for|but|you|your|our|his|her|him|will|until|before|after|between|among|because|why|how)\b/i.test(w.english));
/* The most frequent words that say something by themselves, whether known or not. None until the meanings have come from Quran Foundation: they are fetched, never in the app. */
export const plainWords = (n: number): Word[] => byFreq().slice(0, n).map(({ arabic, english }) => ({ arabic, english }));

/*
  The words they met most in the ayahs they read, the most met first, and how
  often: an ayah read on three days counts three times. Not the little joining
  words (in, from, that), which would be all ten of them for everybody. None
  for someone who has not met ten yet.
*/
export type Met = Word & { times: number };
export function mostMet(seen: Record<number, number>, n = 10): Met[] {
  const p = wordsMap();
  if (!p) return [];
  const times = new Map<number, number>();
  for (const [at, days] of Object.entries(seen)) {
    const g = Number(at);
    for (let i = p.ayahStart[g]; i < p.ayahStart[g + 1]; i++) {
      for (const l of [p.first[i], p.second[i]]) if (l >= 0 && WORDS.lemmas[l].kind === "content") times.set(l, (times.get(l) ?? 0) + days);
    }
  }
  if (times.size < n) return [];
  return [...times]
    .sort((a, b) => b[1] - a[1] || WORDS.lemmas[b[0]].freq - WORDS.lemmas[a[0]].freq)
    .slice(0, n)
    .map(([l, t]) => ({ arabic: WORDS.lemmas[l].face, english: canShowGloss(WORDS.lemmas[l].gloss) ? WORDS.lemmas[l].gloss.text : "", times: t }));
}

export function myMine(): Mine {
  const p = usePrefs.getState();
  const known = new Set(useWordsKnown.getState().known);
  return mineOf(myFigures(), {
    readLog: p.readLog ?? {},
    spent: useTimeSpent.getState().days,
    passedAt: useQuranStatus.getState().passedAt ?? {},
    bookmarkAt: Object.fromEntries(Object.entries(p.bookmarkAt ?? {}).filter(([g]) => p.bookmarks.includes(Number(g)))),
    reciter: reciterName(p.reciterId ?? 7),
    words: byFreq().filter((w) => known.has(w.id)).slice(0, 12),
  });
}
const NONE: Raw = { readLog: {}, spent: {}, passedAt: {}, bookmarkAt: {}, reciter: "", words: [] };
/* Someone who hardly used Durus. */
export const lightMine = (): Mine => mineOf(figuresOf({ ...NONE, barakah: [], words: 0, share: 0, began: [LAUNCH_DAY] }), NONE);
/* A full one, for the preview. Sample numbers. */
export function sampleMine(): Mine {
  const at = (d: number) => new Date(`${YEAR}-12-${d}T12:00:00`).getTime();
  const run = (s: number, from: number, n: number) => Array.from({ length: n }, (_, k) => globalIndex(s, from + k));
  const raw: Raw = {
    readLog: {
      [`${YEAR}-12-17`]: run(1, 1, 7),
      [`${YEAR}-12-18`]: [...run(18, 1, 60), ...run(67, 1, 30)],
      [`${YEAR}-12-20`]: run(67, 1, 30),
      [`${YEAR}-12-21`]: run(2, 1, 74),
      [`${YEAR}-12-23`]: run(67, 1, 12),
      [`${YEAR}-12-25`]: run(18, 1, 110),
      [`${YEAR}-12-27`]: run(36, 1, 83),
      [`${YEAR}-12-29`]: run(67, 1, 30),
    },
    spent: { [`${YEAR}-12-18`]: { read: 1500, listen: 900, recite: 0 }, [`${YEAR}-12-22`]: { read: 0, listen: 4100, recite: 0 }, [`${YEAR}-12-26`]: { read: 300, listen: 3400, recite: 660 } },
    passedAt: Object.fromEntries(run(112, 1, 4).map((g) => [g, at(24)])),
    bookmarkAt: { [globalIndex(94, 6)]: at(19) },
    reciter: reciterName(7),
    words: plainWords(12),
  };
  return mineOf(figuresOf({ ...raw, barakah: [], words: 64, share: 0.2, began: [`${YEAR}-12-17`] }), raw);
}
export const nameOf = (s: number) => SURAHS[s - 1];
