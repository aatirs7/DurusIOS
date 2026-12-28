import { plain } from "./mushafPage";
import { rulesOf } from "./tajweedAt";
import { asPrinted } from "./tajweedPrint";

/* Each word as the source marks it, the one after it (or before), and how the printed Tajweed Quran colours it, looked at on 28 Dec in its own typeface. */
const NEXT: [string, string, string, string][] = [
  ["hudan min (2:5): the strokes grey, dal and yaa plain", "هُ{gدٗى}", "{gمِّ}", "هُد{sٗ}ى"],
  ["hudan lil (2:2)", "هُ{wدٗى}", "{wلِّ}لۡمُتَّقِ{pي}نَ", "هُد{sٗ}ى"],
  ["an alif with a stop sign", "صَلۡ{wدٗاۖ}", "{wلَّ}ا", "صَلۡد{sٗ}اۖ"],
  ["min qablika (2:4)", "مِ{gن}", "{gقَ}{qبۡ}لِكَ", "مِ{gن}"],
  ["fa man ya'mal (99:7)", "فَمَ{gن}", "{gيَ}عۡمَلۡ", "فَمَ{sن}"],
  ["tarmihim bi (105:4)", "تَرۡمِيهِ{gم}", "{gبِ}حِجَارَةٖ", "تَرۡمِيهِ{gم}"],
  ["at'amahum min (106:4): the first meem plain", "أَطۡعَمَهُ{gم}", "{gمِّ}ن", "أَطۡعَمَهُم"],
  ["shay'in qadir: only the strokes", "شَ{gيۡءٖ}", "{gقَ}دِ{pي}رٞ", "شَيۡء{gٖ}"],
];
it.each(NEXT)("%s", (_, word, after, want) => {
  expect(asPrinted(word, undefined, after)).toBe(want);
  expect(plain(want)).toBe(plain(word));
});
it("the letter after: green when it carries the hum, plain when it does not", () => {
  expect(asPrinted("{gمِّ}", "هُ{gدٗى}")).toBe("{gمِّ}");
  expect(asPrinted("{gيَ}عۡمَلۡ", "فَمَ{gن}")).toBe("{gيَ}عۡمَلۡ");
  expect(asPrinted("{gقَ}{qبۡ}لِكَ", "مِ{gن}")).toBe("قَ{qبۡ}لِكَ");
  expect(asPrinted("{gبِ}حِجَارَةٖ", "تَرۡمِيهِ{gم}")).toBe("بِحِجَارَةٖ");
});
it("within a word, and before baa", () => {
  expect(asPrinted("لَيُ{gنۢبَ}ذَ{gنَّ}")).toBe("لَيُ{sن}{gۢ}بَذَ{gنَّ}");
  expect(asPrinted("يُ{gنفِ}قُ{pو}نَ")).toBe("يُ{gن}فِقُ{pو}نَ");
});
it("still names the rule of what is coloured", () => {
  expect(rulesOf({ text: "هُد{sٗ}ى", after: "{gمِّ}" }, null)).toEqual(["Idghaam with ghunnah"]);
  expect(rulesOf({ text: "عَ{qدۡ}ل{sٞ}", after: "{gوَ}لَا" }, 3)).toContain("Idghaam with ghunnah");
  expect(rulesOf({ text: "لَيُ{sن}{gۢ}بَ" }, null)).toEqual(["Iqlaab"]);
});
