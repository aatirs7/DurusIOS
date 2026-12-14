/*
  The Quran's own words for the search checker (ask.ts vet): Tanzil Simple
  Clean, verbatim, one ayah per entry in mushaf order. The checker reads the
  real ayahs instead of trusting the model's memory of them.
*/
import TEXT from "../assets/quran/search.json";

import { AYAH_COUNTS } from "./ask";

/* Built on first use: ask.ts imports this file, so AYAH_COUNTS is not ready while it loads. */
let starts: number[] | null = null;

export function ayahText(surah: number, ayah: number): string {
  if (!starts) {
    starts = [];
    let at = 0;
    for (const n of AYAH_COUNTS) {
      starts.push(at);
      at += n;
    }
  }
  return (TEXT as { text: string[] }).text[starts[surah - 1] + ayah - 1] ?? "";
}
