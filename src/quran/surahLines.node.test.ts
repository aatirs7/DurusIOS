import { SURAH_LINES, surahLine } from "./surahLines";

describe("surah lines", () => {
  it("has one short line for each of the 114 surahs", () => {
    expect(SURAH_LINES).toHaveLength(115);
    for (let n = 1; n <= 114; n++) {
      expect(surahLine(n).length).toBeGreaterThan(10);
      expect(surahLine(n).length).toBeLessThan(90);
      expect(surahLine(n)).not.toMatch(/—/);
    }
    expect(surahLine(12)).toMatch(/Yusuf/);
    expect(surahLine(18)).toMatch(/cave/);
  });
});
