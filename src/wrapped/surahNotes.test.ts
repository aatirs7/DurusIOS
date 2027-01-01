import { SURAHS } from "@/quran/tanzil";
import { surahForDisplay } from "@/quran/text";

import { SURAH_NOTES } from "./surahNotes";

/* Letters only, so the vowel marks never decide a count. */
const bare = (s: string) => s.normalize("NFD").replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u0653-\u0655]/g, "").replace(/[\u0671\u0622\u0623\u0625]/g, "\u0627");
const surah = (n: number) => surahForDisplay(n).ayahs.map(bare);
const having = (n: number, part: string) => surah(n).filter((a) => a.includes(part)).length;
const count = (s: string) => s.split(" ").filter(Boolean).length;

it("has a short line for every surah, and only points at ayahs that are there", () => {
  expect(SURAH_NOTES).toHaveLength(115);
  expect(new Set(SURAH_NOTES.slice(1)).size).toBe(114);
  SURAH_NOTES.slice(1).forEach((x, i) => {
    expect(x.length).toBeGreaterThan(20);
    expect(x.length).toBeLessThan(125);
    expect(x).not.toMatch(/\u2014|hadith|reward|whoever (reads|recites)/i);
    const at = [...x.matchAll(/ayahs? (\d+)(?: (?:and|to) (\d+))?/gi)].flatMap((m) => [m[1], m[2]].filter(Boolean).map(Number));
    for (const a of at) expect(a).toBeLessThanOrEqual(SURAHS[i].ayahs);
  });
});

it("counts what it says it counts, in the text itself", () => {
  const all = SURAHS.flatMap((_, i) => surah(i + 1).map((a, k) => ({ at: `${i + 1}:${k + 1}`, n: count(a) })));
  expect(all.sort((a, b) => b.n - a.n)[0].at).toBe("2:282");
  expect(Math.max(...SURAHS.map((s) => s.ayahs))).toBe(SURAHS[1].ayahs);
  expect(SURAHS[0].ayahs).toBe(7);
  expect(SURAHS.filter((_, i) => i > 0 && !surahForDisplay(i + 1).basmala).map((s) => s.en)).toEqual([SURAHS[8].en]);
  expect(having(26, bare("لهو العزيز الرحيم"))).toBe(8);
  expect(having(54, bare("فهل من مدكر"))).toBeGreaterThanOrEqual(4);
  expect(having(54, bare("يسرنا"))).toBe(4);
  expect(having(55, bare("تكذبان"))).toBe(31);
  expect(having(77, bare("ويل يومئذ"))).toBe(10);
  expect(having(58, bare("لله")) + surah(58).filter((a) => !a.includes("لله") && /الله/.test(a)).length).toBe(SURAHS[57].ayahs);
  expect(surah(81).slice(0, 13).join(" ").split(" ").filter((w) => /^و?اذا$/.test(w))).toHaveLength(12);
  expect(surah(114).filter((a) => a.endsWith(bare("الناس")))).toHaveLength(5);
  expect(SURAHS.reduce((m, s, i) => (surah(i + 1).reduce((n, a) => n + count(a), 0) < surah(m + 1).reduce((n, a) => n + count(a), 0) ? i : m), 0)).toBe(107);
  expect(surah(108).reduce((n, a) => n + count(a), 0)).toBe(10);
  expect(surah(101).slice(0, 3).filter((a) => a.endsWith(bare("القارعة")))).toHaveLength(3);
  expect([97, 103, 105, 112].map((n) => SURAHS[n - 1].ayahs)).toEqual([5, 3, 5, 4]);
  expect(SURAHS[113].ayahs).toBe(6);
});
