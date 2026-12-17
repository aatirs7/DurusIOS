import { useSyncExternalStore } from "react";

/*
  How each word of the mushaf looks while reciting along: hidden until said,
  being said, or to check. Kept outside React so that a word said redraws
  that word and the one before it, never the whole page.
*/
export type AlongLook = {
  /* Global index of the first ayah hidden, or null when nothing is. */
  hideFrom: number | null;
  /* Words said so far, by "surah:ayah". */
  heard: Record<string, number>;
  /* "surah:ayah:word" being said. */
  now: string | null;
  /* "surah:ayah:word" to check. */
  marks: ReadonlySet<string>;
  /* The same, for a vowel heard wrong: a hint, so it looks different. */
  vowels?: ReadonlySet<string>;
};
export type WordState = "hidden" | "now" | "check" | "vowel" | null;

const NONE: AlongLook = { hideFrom: null, heard: {}, now: null, marks: new Set() };
let look = NONE;
const subs = new Set<() => void>();

export function setAlongLook(next: AlongLook | null): void {
  look = next ?? NONE;
  subs.forEach((f) => f());
}

/* A marked word always shows, as in the reader. `n` is 0 for an ayah's number, which always shows too. */
export function wordState(l: AlongLook, g: number, ayah: string, n: number): WordState {
  if (n === 0) return null;
  if (l.marks.has(`${ayah}:${n}`)) return "check";
  if (l.vowels?.has(`${ayah}:${n}`)) return "vowel";
  if (l.hideFrom !== null && g >= l.hideFrom && n > (l.heard[ayah] ?? 0)) return "hidden";
  return l.now === `${ayah}:${n}` ? "now" : null;
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export function useWordState(g: number, ayah: string, n: number): WordState {
  const get = () => wordState(look, g, ayah, n);
  return useSyncExternalStore(subscribe, get, get);
}
