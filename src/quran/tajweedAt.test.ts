import { rulesOf, unitRules } from "./tajweedAt";
import { TAJWEED_RULES } from "./tajweedRules";

/* The rule of a coloured letter, by its real name. All 604 pages were compared with the source by hand (17 Dec). */
const names = (text: string, before?: string, after?: string) => rulesOf({ text, before, after }, null);

it("names the rule of every example in the rule cards", () => {
  for (const r of TAJWEED_RULES) {
    const words = r.example.text.split(" ");
    const found = words.flatMap((w, i) => names(w, words[i - 1], words[i + 1]));
    expect([r.name, found]).toEqual([r.name, expect.arrayContaining([r.name])]);
  }
});
it("reads a noon or tanween with the word after it", () => {
  expect(names("مِ{gن}", undefined, "{gشَ}رِّ")).toEqual(["Ikhfaa"]);
  expect(names("{gشَ}رِّ", "مِ{gن}")).toEqual(["Ikhfaa"]);
  expect(names("مَرَ{gضٗا}", undefined, "{gوَ}لَهُمۡ")).toEqual(["Idghaam with ghunnah"]);
  expect(names("مَثَلٗ{gا}", undefined, "{gمَّ}ا")).toEqual(["Idghaam with ghunnah"]);
  expect(names("أَلِي{gمُۢ}", undefined, "{gبِ}مَا")).toEqual(["Iqlaab"]);
});
it("tells the two joined and separated madds apart by where the hamza is", () => {
  expect(names("{sٱل}سَّمَ{oآ}ءَ")).toContain("Madd muttasil");
  expect(names("قَالُ{oوٓ}{sاْ}", undefined, "إِ{gنَّ}مَا")).toEqual(["Madd munfasil", "Silent letters"]);
});
it("puts the piece touched first, and leaves plain letters unnamed", () => {
  const w = { text: "{sٱل}{gنَّ}{pا}سِ" };
  expect(rulesOf(w, null)[0]).toBe("Hamzat wasl");
  expect(rulesOf(w, 1)[0]).toBe("Ghunnah");
  expect(unitRules("قُلۡ", null, null).every((u) => u.name === null)).toBe(true);
});
