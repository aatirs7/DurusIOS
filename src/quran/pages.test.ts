import { pageOf } from "./pages";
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
