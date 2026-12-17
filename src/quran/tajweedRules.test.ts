import { footnoted, superscript } from "@/quran/footnotes";

import { runs } from "./mushafPage";
import { wordState } from "./mushafAlong";
import { TAJWEED_RULES } from "./tajweedRules";
import { SURAHS } from "./tanzil";
import { ayahForDisplay } from "./text";

/* Letters only, one form each: the Hafs font and Tanzil write some marks differently. */
const bones = (t: string) => t.replace(/[^\u0621-\u064A\u0671]/g, "").replace(/\u0671/g, "\u0627").replace(/\u0640/g, "");

it.each(TAJWEED_RULES.map((r) => [r.name, r] as const))("%s: its example is those words of that ayah, with the rule marked", (_, r) => {
  const { surah, ayah, from, to, text } = r.example;
  expect([1, 37, 59, 78, 82]).not.toContain(surah);
  const words = ayahForDisplay(SURAHS[surah - 1].start + ayah - 1).split(" ").slice(from - 1, to);
  expect(text.split(" ")).toHaveLength(words.length);
  expect(bones(runs(text).map((x) => x.text).join("")).replace(/[\u0622]/g, "\u0627")).toBe(bones(words.join("")).replace(/[\u0622]/g, "\u0627"));
  /* Only its own colour; a merged noon is grey beside it. */
  const used = new Set(runs(text).flatMap((x) => x.rule ?? []));
  expect(used).toContain(r.color);
  used.delete(r.color);
  used.delete("s");
  expect(used.size).toBe(0);
});

it("a footnote's number sits on its word, which is the button; the words never change", () => {
  const parts = [{ text: "establish prayer," }, { footnote: 1, mark: "1" }, { text: " and spend out of what We" }, { footnote: 2, mark: "2" }, { text: " have provided" }];
  const out = footnoted(parts);
  expect(out).toEqual([
    { text: "establish " },
    { text: "prayer,", note: 1, mark: "1" },
    { text: " and spend out of " },
    { text: "what We", note: 2, mark: "2" },
    { text: " have provided" },
  ]);
  expect(out.map((p) => p.text).join("")).toBe(parts.map((p) => ("text" in p ? p.text : "")).join(""));
  expect(superscript("12")).toBe("\u00B9\u00B2");
  expect(footnoted([{ footnote: 3, mark: "3" }, { text: "Say" }])[0]).toEqual({ text: "", note: 3, mark: "3" });
});

it("the mushaf hides a word until it is said, and always shows one to check", () => {
  const l = { hideFrom: 7, heard: { "2:1": 1 }, now: "2:1:1", marks: new Set(["2:2:3"]) };
  expect(wordState(l, 7, "2:1", 1)).toBe("now");
  expect(wordState(l, 8, "2:2", 1)).toBe("hidden");
  expect(wordState(l, 8, "2:2", 3)).toBe("check");
  expect(wordState(l, 8, "2:2", 0)).toBeNull();
  expect(wordState(l, 6, "1:7", 1)).toBeNull();
});
