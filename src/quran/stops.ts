import { BASMALA_SPLIT } from "./tanzil";
import { quranText, refOf } from "./text";

/*
  The stop signs of the printed mushaf, for showing on the ayah by ayah page
  (28 Dec). Tanzil's, as delivered; assets/quran/stops.json keeps only where
  they stand (scripts/make-stops.ts), and they are put after their words when
  drawn. The text itself stays without them, since its words are counted.
*/
type StopFile = { stops: Record<string, [number, string][]> };
let file: StopFile["stops"] | null = null;
const SPLIT = new Set(BASMALA_SPLIT);
/* Held to its word, so a sign never opens a line. */
const HOLD = "\u00A0";

/* The signs after each word of an ayah as shown (its basmala set apart), "" for none. One word, in 36:52, has two. */
export function stopsOf(index: number): string[] {
  file ??= (require("../../assets/quran/stops.json") as StopFile).stops;
  const { surah, ayah } = refOf(index);
  const cut = ayah === 1 && SPLIT.has(surah) ? 4 : 0;
  const out = new Array<string>(quranText()[index].split(" ").length - cut).fill("");
  for (const [after, sign] of file[index] ?? []) out[after - 1 - cut] += `${HOLD}${sign}`;
  return out;
}

/* An ayah's words, each with the sign that follows it. The number of words does not change. */
export function withStops(words: readonly string[], index: number): string[] {
  const stops = stopsOf(index);
  return stops.length === words.length ? words.map((w, i) => w + stops[i]) : [...words];
}
