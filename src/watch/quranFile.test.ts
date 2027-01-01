import { SURAHS, TOTAL_AYAHS } from "@/quran/tanzil";
import { quranText, surahForDisplay } from "@/quran/text";

/* The watch's own copy of the Quran (scripts/make-watch-quran.ts) is the phone's, letter for letter. */
const file = require("../../targets/watch/quran.json") as { notice: string; surahs: { basmala: string | null; ayahs: string[] }[] };
const names = require("../../targets/watch/surahs.json") as { n: number; ar: string; en: string; ayahs: number }[];
const source = require("../../assets/quran/uthmani.json") as { notice: string };

it("holds all 6,236 ayahs and every basmala as the phone shows them", () => {
  let ayahs = 0;
  let wrong = 0;
  expect(file.surahs).toHaveLength(114);
  for (const s of SURAHS) {
    const phone = surahForDisplay(s.n);
    const watch = file.surahs[s.n - 1];
    if (watch.basmala !== phone.basmala || watch.ayahs.length !== s.ayahs) wrong++;
    phone.ayahs.forEach((text, i) => {
      ayahs++;
      if (watch.ayahs[i] !== text) wrong++;
    });
  }
  expect(ayahs).toBe(6236);
  expect(wrong).toBe(0);
});

it("gives Tanzil's own text back when the basmalas are joined on again", () => {
  const lines = file.surahs.flatMap((s) => (s.basmala ? [`${s.basmala} ${s.ayahs[0]}`, ...s.ayahs.slice(1)] : s.ayahs));
  expect(lines).toHaveLength(TOTAL_AYAHS);
  expect(lines.filter((l, i) => l !== quranText()[i])).toEqual([]);
});

it("carries Tanzil's notice, and the app's surah names", () => {
  expect(file.notice).toBe(source.notice);
  expect(names).toEqual(SURAHS.map(({ n, ar, en, ayahs }) => ({ n, ar, en, ayahs })));
});
