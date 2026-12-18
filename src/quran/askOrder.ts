import { SURAHS } from "./tanzil";

/*
  Ayahs before whole surahs in search answers (owner, 18 Dec: "what will
  happen to us on judgment day" gave four whole surahs; "it should always
  prioritize individual ayat"). A whole surah leads only when the search asks
  for a surah: by the word, or by being a surah's name and nothing else.

  The server orders its answers the same way (server/ask.ts ayahsFirst;
  askOrder.node.test.ts keeps the two in step). This copy is for answers
  already on the phone: the ones bundled in the app and the ones kept from
  earlier searches.
*/

type Place = { ref: string; reason: string; near?: boolean };
type Answer = { results: Place[]; ayahsFirst?: boolean };

const fold = (w: string) => w.replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/ii/g, "i");
const letters = (s: string) => fold(s.toLowerCase().replace(/['\u2019`]/g, "").replace(/[^a-z]/g, ""));
const NAMES = new Set(SURAHS.flatMap((s) => [letters(s.en), letters(s.en.replace(/^(?:Al|An|Ar|As|Ash|At|Ad|Adh|Az)-/, ""))]));

export function asksForSurah(q: string): boolean {
  if (/\b(?:surahs?|surat|suras?|soorah|chapters?|quls?)\b/.test(q)) return true;
  const w = letters(q.replace(/^the /, ""));
  return w.length >= 2 && (NAMES.has(w) || NAMES.has(`al${w}`));
}

const whole = (ref: string) => !ref.includes(":");

/* The same places, single ayahs and ranges first, whole surahs after (the other way round when a surah was asked for); the ones only close to the search stay last. */
export function ayahsFirst<T extends Answer>(a: T, q: string): T {
  if (!a.results.some((r) => whole(r.ref))) return a;
  const surahLeads = asksForSurah(q);
  const rank = (r: Place) => (r.near ? 2 : 0) + (whole(r.ref) === surahLeads ? 0 : 1);
  const results = a.results.map((r, i) => ({ r, i })).sort((x, y) => rank(x.r) - rank(y.r) || x.i - y.i).map((x) => x.r);
  return results.every((r, i) => r === a.results[i]) ? a : { ...a, results };
}

/* Kept or bundled from before ayahs led: whole surahs only, for a search that did not ask for a surah. The server is asked again. */
export function needsAyahs(a: Answer | null | undefined, q: string): boolean {
  return !!a && !a.ayahsFirst && a.results.length >= 2 && a.results.every((r) => whole(r.ref)) && !asksForSurah(q);
}
