import { wordsIn, withScript } from "./indopak";
import type { QfAyah } from "./qf";
import { quranText } from "./text";

jest.mock("./remote", () => ({ indopakStored: () => null, loadIndopak: async () => [] }));
/* Made up lines in the shape of the text: never Quran Foundation's own. */
const layer = (n: number): QfAyah => ({ key: "1:1", translation: null, audio: null, words: Array.from({ length: n }, (_, i) => ({ position: i + 1, text: "x", meaning: `m${i}`, translit: null, audio: null })) });

it("keeps a pause sign with its word, and a small nun with the next", () => {
  expect(wordsIn("با تا \u06da جا \u06df\u06d9")).toEqual(["با", "تا \u06da", "جا \u06df\u06d9"]);
  expect(wordsIn("با \uf61fلتا")).toEqual(["با", "\uf61fلتا"]);
  /* A whole word drawn as one character, and the two that count as one (72:16). */
  expect(wordsIn("با \uf658 تا")).toEqual(["با", "\uf658", "تا"]);
  expect(wordsIn("با \u0644\u0651\u064e\u0648\u0650 تا")).toEqual(["با \u0644\u0651\u064e\u0648\u0650", "تا"]);
});
it("splits the Uthmani text exactly as before", () => {
  expect(quranText().every((t) => wordsIn(t).join("|") === t.split(" ").join("|"))).toBe(true);
});
it("puts its words over their meanings, also where two are counted as one", () => {
  expect(withScript(layer(2), "با تا")!.words.map((w) => [w.text, w.meaning])).toEqual([["با", "m0"], ["تا", "m1"]]);
  expect(withScript(layer(2), "با بَعْدَ مَا")!.words.map((w) => w.text)).toEqual(["با", "بَعْدَ مَا"]);
  /* Words that do not line up are left as they were. */
  expect(withScript(layer(5), "با تا")!.words[0].text).toBe("x");
});
