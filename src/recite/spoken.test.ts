import { bestSpoken, spokenFix } from "./spoken";

it("puts Allah back where the phone heard something else", () => {
  expect(spokenFix("Giving something up for the sake of a law")).toBe("Giving something up for the sake of Allah");
  expect(spokenFix("for the sake of the law")).toBe("for the sake of Allah");
  expect(spokenFix("a law's mercy")).toBe("Allah's mercy");
  expect(spokenFix("trusting allah")).toBe("trusting Allah");
  expect(spokenFix("the Koran")).toBe("the Quran");
});
it("leaves real words alone", () => {
  for (const t of ["breaking a law", "a law about inheritance", "surah ala", "he is all alone", "patience in hardship", "a lawful trade"]) expect(spokenFix(t)).toBe(t);
});
it("prefers the guess that has Allah in it", () => {
  expect(bestSpoken(["for the sake of a lot", "for the sake of Allah"])).toBe("for the sake of Allah");
  expect(bestSpoken(["a lot of wealth", "Allah of wealth"])).toBe("a lot of wealth");
  expect(bestSpoken(["patience", "patients"])).toBe("patience");
  expect(bestSpoken([])).toBe("");
});
