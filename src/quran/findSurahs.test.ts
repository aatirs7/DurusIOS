/* The Read tab's surah finder: number, loose name, Arabic, meaning. */
import { findAyah, findSurahs } from "./search";
import { SURAHS } from "./tanzil";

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
  /* Owner, 17 Dec: surah 30 reads Ar-Rum; the older spelling still finds it. */
  test("Ar-Rum by either spelling", () => {
    for (const q of ["room", "rum", "ar-rum", "ar room", "Ar-Room", "ar rum", "surah rum"]) expect(findSurahs(q)[0]).toBe(30);
    expect(findAyah("rum 21")).toEqual({ surah: 30, ayah: 21 });
    expect(findAyah("room 21")).toEqual({ surah: 30, ayah: 21 });
  });
  test("by meaning and in Arabic", () => {
    expect(findSurahs("the cave")).toContain(18);
    expect(findSurahs("الكهف")).toEqual([18]);
  });
  /* Owner, 28 Dec: Search knew "surah as saffat ayah 180", Read did not. */
  test("still there while the word ayah is being typed", () => {
    for (const q of ["surah as saffat", "surah as saffat a", "surah as saffat ay", "surah as saffat ayah", "As-Saffat, ayah"]) expect(findSurahs(q)[0]).toBe(37);
  });
  test("by the spellings people use", () => {
    const said: Record<string, number> = { baqarah: 2, "al baqarah": 2, fatihah: 1, "ali imran": 3, nisa: 4, maidah: 5, tawbah: 9, tauba: 9, yaseen: 36, yasin: 36, waqiah: 56, mominoon: 23, jumuah: 62, qiyamah: 75, ikhlas: 112, taha: 20, "ar rehman": 55, rahman: 55, zalzalah: 99, humazah: 104, kawsar: 108, kauthar: 108, takasur: 102, nuh: 71, qaf: 50, kafirun: 109 };
    expect(Object.entries(said).filter(([q, n]) => findSurahs(q)[0] !== n).map(([q]) => [q, findSurahs(q)])).toEqual([]);
  });
  test("every surah by its own name", () => {
    expect(SURAHS.filter((s) => findSurahs(s.en)[0] !== s.n).map((s) => s.en)).toEqual([]);
  });
  test("nothing for nothing", () => {
    expect(findSurahs("  ")).toEqual([]);
    expect(findSurahs("zzzzqq")).toEqual([]);
  });
});

describe("findAyah", () => {
  it("reads surah and ayah in the usual ways", () => {
    expect(findAyah("2:255")).toEqual({ surah: 2, ayah: 255 });
    expect(findAyah("2 255")).toEqual({ surah: 2, ayah: 255 });
    expect(findAyah(" 18.10 ")).toEqual({ surah: 18, ayah: 10 });
    expect(findAyah("kahf 10")).toEqual({ surah: 18, ayah: 10 });
    expect(findAyah("al-kahf:10")).toEqual({ surah: 18, ayah: 10 });
  });
  it("reads the words surah and ayah", () => {
    for (const q of ["surah as saffat ayah 180", "Surah As-Saffat, Ayah 180", "as saffat verse 180", "surah 37 ayah 180", "37 ayah 180", "saffat ayah no 180", "ayah 180 of surah as saffat", "الصافات ١٨٠", "سورة الصافات آية ١٨٠"])
      expect([q, findAyah(q)]).toEqual([q, { surah: 37, ayah: 180 }]);
    expect(findAyah("surah baqarah ayah 255")).toEqual({ surah: 2, ayah: 255 });
    expect(findAyah("ayah 5")).toBeNull();
  });
  it("says when the ayah is past the surah's end", () => {
    expect(findAyah("1:8")).toEqual({ surah: 1, ayah: null });
  });
  it("leaves plain numbers and names to the surah finder", () => {
    expect(findAyah("2")).toBeNull();
    expect(findAyah("surah 2")).toBeNull();
    expect(findAyah("kahf")).toBeNull();
    expect(findAyah("115:1")).toBeNull();
    expect(findAyah("2:")).toBeNull();
    expect(findSurahs("2:")[0]).toBe(2);
  });
});
