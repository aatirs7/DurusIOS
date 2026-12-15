import { foldStatus, totals } from "@/quran/status";
import { SURAHS } from "@/quran/tanzil";

import { screenshotFill } from "./screenshotFill";

describe("screenshot fill", () => {
  const now = Date.UTC(2026, 11, 15);
  const fill = screenshotFill(now);
  const t = totals(foldStatus(fill.events));

  it("marks about a quarter of the Quran, all of it passed", () => {
    expect(t.ayahsMemorized).toBeGreaterThan(1400);
    expect(t.ayahsMemorized).toBeLessThan(2000);
    expect(fill.passed.length).toBe(t.ayahsMemorized);
  });

  it("keeps every mark in the past eight weeks", () => {
    for (const e of fill.events) {
      expect(e.at).toBeLessThan(now);
      expect(e.at).toBeGreaterThan(now - 57 * 86_400_000);
    }
  });

  it("fills Juz Amma and Ayat al-Kursi", () => {
    const m = foldStatus(fill.events).memorized;
    expect(m[SURAHS[113].start]).toBe(1);
    expect(m[SURAHS[1].start + 254]).toBe(1);
    expect(m[SURAHS[1].start + 200]).toBe(0);
  });
});
