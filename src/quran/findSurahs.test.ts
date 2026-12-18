/* The Read tab's surah finder: number, loose name, Arabic, meaning. */
import { findAyah, findSurahs } from "./search";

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
