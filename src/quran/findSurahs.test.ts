/* The Read tab's surah finder: number, loose name, Arabic, meaning. */
import { findSurahs } from "./search";

describe("findSurahs", () => {
  test("by number, digit by digit", () => {
    expect(findSurahs("18")[0]).toBe(18);
    expect(findSurahs("1")).toContain(10);
    expect(findSurahs("1")[0]).toBe(1);
    expect(findSurahs("surah 36")[0]).toBe(36);
  });
  test("by name, spelled loosely", () => {
    expect(findSurahs("kahf")[0]).toBe(18);
    expect(findSurahs("al kahf")[0]).toBe(18);
    expect(findSurahs("surah maryam")[0]).toBe(19);
    expect(findSurahs("baq")).toContain(2);
  });
  test("by meaning and in Arabic", () => {
    expect(findSurahs("the cave")).toContain(18);
    expect(findSurahs("الكهف")).toEqual([18]);
  });
  test("nothing for nothing", () => {
    expect(findSurahs("  ")).toEqual([]);
    expect(findSurahs("zzzzqq")).toEqual([]);
  });
});
