import { useEffect, useState } from "react";

import type { QfAyah } from "./qf";
import { indopakStored, loadIndopak } from "./remote";
import { surahForDisplay } from "./text";

/*
  The IndoPak script, as the Quran is printed and read in South Asia (a
  friend of the owner's, 17 Dec). The text is Quran Foundation's
  (text_indopak_nastaleeq), never in the app or git: it is fetched, kept on
  the phone and refreshed weekly like their translations. Its typeface,
  AlQuran IndoPak by QuranWBW, is the only one that draws it, so the two are
  always used together and never apart: until a surah's text is on the phone
  the reader shows the Uthmani text in Amiri Quran.

  Word for word it lines up with the Uthmani text in all 6,236 ayahs, so
  lighting, reciting along and word meanings work the same.
*/

/*
  An ayah's words. Pause signs stand after a space here and belong to the word
  before. Four of the typeface's own characters are letters, not signs: a small
  nun (U+F61F, U+F65E) and two whole words drawn as one (18:19, 73:20). In
  72:16 two written words are one in the Uthmani text.
*/
const BETWEEN = /[ ](?![\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\ue000-\uf61e\uf620-\uf657\uf659-\uf65d\uf65f-\uf665\uf667-\uf8ff]|\u0644\u0651\u064e\u0648\u0650(?: |$))/;
export const wordsIn = (text: string): string[] => text.split(BETWEEN);

/* Quran Foundation's word list for an ayah, in this script. In four ayahs it counts two words as one. */
export function withScript<T extends QfAyah | null | undefined>(layer: T, text: string): T {
  if (!layer || layer.words.length === 0) return layer;
  const own = wordsIn(text);
  if (own.length === layer.words.length + 1) {
    const at = own.findIndex((w, i) => (w === "بَعْدَ" && own[i + 1] === "مَا") || w === "اِلْ");
    if (at >= 0) own.splice(at, 2, `${own[at]} ${own[at + 1]}`);
  }
  if (own.length !== layer.words.length) return layer;
  return { ...layer, words: layer.words.map((w, i) => ({ ...w, text: own[i] })) };
}

export type Script = { basmala: string | null; ayahs: string[] };

function scriptOf(surah: number, get: (n: number) => string[] | null): Script | null {
  const ayahs = get(surah);
  const opening = get(1);
  if (!ayahs || !opening) return null;
  /* Shown only if its words are the Uthmani text's, one to one: marks and lighting go by them. */
  if (!surahForDisplay(surah).ayahs.every((t, i) => t.split(" ").length === wordsIn(ayahs[i]).length)) return null;
  /* The basmala over a surah is 1:1 without the sign that ends it. */
  return { basmala: surahForDisplay(surah).basmala ? opening[0].replace(/ \u06df.*$/, "") : null, ayahs };
}

/* A surah in this script when it is wanted and on the phone, fetched when it is not; `failed` when it could not be. */
export function useIndopak(surah: number | null, wanted: boolean): { script: Script | null; failed: boolean } {
  const key = wanted && surah ? surah : 0;
  const [got, setGot] = useState<{ key: number; script: Script | null; failed: boolean }>(() => ({ key, script: key ? scriptOf(key, indopakStored) : null, failed: false }));
  /* Another surah: what the phone has, in the same frame. */
  let now = got;
  if (got.key !== key) {
    now = { key, script: key ? scriptOf(key, indopakStored) : null, failed: false };
    setGot(now);
  }
  useEffect(() => {
    if (!key) return;
    let on = true;
    Promise.all([loadIndopak(1), loadIndopak(key)]).then(
      () => on && setGot((g) => (g.key === key && !g.script ? { key, script: scriptOf(key, indopakStored), failed: false } : g)),
      () => on && setGot((g) => (g.key === key && !g.script ? { ...g, failed: true } : g)),
    );
    return () => {
      on = false;
    };
  }, [key]);
  return now;
}
