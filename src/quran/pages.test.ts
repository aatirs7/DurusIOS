import { PAGES, pageContent, pageOf } from "./pages";
import { PAGE_STARTS, SURAHS } from "./tanzil";

describe("pageOf", () => {
  it("knows the mushaf's well known pages", () => {
    expect(PAGE_STARTS.length).toBe(604);
    expect(pageOf(0)).toBe(1); // Al-Faatiha
    expect(pageOf(7)).toBe(2); // Al-Baqarah 1
    expect(pageOf(SURAHS[1].start + 254)).toBe(42); // Ayat al-Kursi, 2:255
    expect(pageOf(SURAHS[17].start)).toBe(293); // Al-Kahf
    expect(pageOf(SURAHS[35].start)).toBe(440); // Yaseen
    expect(pageOf(SURAHS[66].start)).toBe(562); // Al-Mulk
    expect(pageOf(6235)).toBe(604); // An-Naas, last ayah
  });
});

describe("pageContent", () => {
  it("puts every ayah on exactly one page", () => {
    let n = 0;
    for (let p = 1; p <= PAGES; p++) n += pageContent(p).filter((x) => x.kind === "ayah").length;
    expect(n).toBe(6236);
  });

  it("starts surahs with their title and basmala", () => {
    const p1 = pageContent(1);
    expect(p1[0]).toEqual({ kind: "surah", surah: 1, basmala: null });
    expect(p1.filter((x) => x.kind === "ayah")).toHaveLength(7);
    const last = pageContent(604);
    expect(last.filter((x) => x.kind === "surah").map((x) => (x.kind === "surah" ? x.surah : 0))).toEqual([112, 113, 114]);
    const ikhlas = last.find((x) => x.kind === "surah");
    expect(ikhlas?.kind === "surah" && ikhlas.basmala).toBeTruthy();
  });
});
