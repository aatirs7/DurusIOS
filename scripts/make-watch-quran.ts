/*
  Writes the Apple Watch app's copy of the Quran from the app's own Tanzil
  text. The watch shows exactly what the phone shows: every ayah and every
  basmala comes from surahForDisplay, letter for letter. Nothing here edits or
  retypes the text. src/watch/quranFile.test.ts proves the files match.

  Usage: npx tsx scripts/make-watch-quran.ts
*/
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { SURAHS } from "../src/quran/tanzil";
import { surahForDisplay } from "../src/quran/text";

const source = JSON.parse(readFileSync(resolve("assets/quran/uthmani.json"), "utf8")) as Record<"source" | "version" | "downloaded" | "notice", string>;

/* Tanzil's notice must travel with every copy of its text. */
const quran = {
  source: source.source,
  version: source.version,
  downloaded: source.downloaded,
  notice: source.notice,
  surahs: SURAHS.map((s) => surahForDisplay(s.n)),
};
writeFileSync(resolve("targets/watch/quran.json"), JSON.stringify(quran) + "\n");

/* The list on its own, so it opens without reading the whole text. */
const surahs = SURAHS.map((s) => ({ n: s.n, ar: s.ar, en: s.en, ayahs: s.ayahs }));
writeFileSync(resolve("targets/watch/surahs.json"), JSON.stringify(surahs) + "\n");
console.log(`${quran.surahs.reduce((n, s) => n + s.ayahs.length, 0)} ayahs`);
