/**
 * @jest-environment node
 */
import { ask, setWordSource } from "../../server/ask";
import { buildIndex, forms, lookup, singleWord } from "../../server/ask-word";

const index = buildIndex([
  { key: "2:26", text: "Indeed, Allāh is not timid to present an example - that of a mosquito or what is smaller than it." },
  { key: "5:31", text: "Then Allāh sent a crow searching in the ground to show him how to hide the disgrace of his brother." },
  { key: "16:68", text: "And your Lord inspired to the bee, \"Take for yourself among the mountains, houses.\"" },
  { key: "29:41", text: "The example of those who take allies other than Allāh is like that of the spider who takes a home." },
  { key: "7:73", text: "This is the she-camel of Allāh [sent] to you as a sign." },
  { key: "2:1", text: "Alif, Lām, Meem. This is the Book about which there is no doubt, a guidance for those who came before and be mindful." },
  { key: "2:2", text: "Those who came and came again." },
  { key: "17:49", text: "When we are bones and crumbled particles, will we be resurrected?" },
  { key: "11:61", text: "And to Thamūd [We sent] their brother Ṣāliḥ." },
]);

describe("one-word search (server/ask-word.ts)", () => {
  it("finds the ayahs that use a word, in any simple form", () => {
    expect(lookup(index, "spider").keys).toEqual(["29:41"]);
    expect(lookup(index, "spiders").keys).toEqual(["29:41"]);
    expect(lookup(index, "crows").keys).toEqual(["5:31"]);
    expect(lookup(index, "camel").keys).toEqual(["7:73"]);
  });

  it("never reads 'bees' as 'be'", () => {
    expect(forms("bees")).not.toContain("be");
    expect(lookup(index, "bees").keys).toEqual(["16:68"]);
  });

  it("fixes a slip, not a different word", () => {
    expect(lookup(index, "spidr")).toMatchObject({ word: "spider", corrected: true, keys: ["29:41"] });
    expect(lookup(index, "spyder")).toMatchObject({ word: "spider", corrected: true });
    expect(lookup(index, "camle")).toMatchObject({ word: "camel", corrected: true });
    expect(lookup(index, "mosqito").keys).toEqual(["2:26"]);
    /* A real word the text does not have stays as typed. */
    expect(lookup(index, "boxes")).toMatchObject({ corrected: false, keys: [] });
    /* Too short to guess at. */
    expect(lookup(index, "owl")).toMatchObject({ corrected: false, keys: [] });
  });

  it("leaves Arabic terms and surah names to the AI", () => {
    expect(singleWord("salah")).toBeNull();
    expect(singleWord("jannah")).toBeNull();
    expect(singleWord("kahf")).toBeNull();
    expect(singleWord("yaseen")).toBeNull();
    expect(singleWord("i feel sad")).toBeNull();
    expect(singleWord("the spider")).toBe("spider");
    expect(singleWord("owl")).toBe("owl");
  });
});

describe("ask() with a single word (server/ask.ts)", () => {
  it("answers from the text and writes over an unchecked kept answer", async () => {
    setWordSource(async () => [
      { key: "29:41", text: "The example of those who take allies other than Allāh is like that of the spider who takes a home." },
      { key: "9:40", text: "If you do not aid him - Allāh has already aided him when those who disbelieved had driven him out." },
    ]);
    const puts: [string, unknown][] = [];
    const store = {
      get: async (q: string) => (q === "spider" ? { line: "The Quran mentions a spider in the story of the cave.", results: [{ ref: "9:40", reason: "Describes a spider spinning a web." }] } : null),
      put: async (q: string, a: unknown) => {
        puts.push([q, a]);
      },
    };
    const a = await ask("spider", {}, store);
    expect(a.results.map((r) => r.ref)).toEqual(["29:41"]);
    expect(a.line).toBe('"Spider" appears in one ayah');
    expect(puts).toHaveLength(1);
    expect(puts[0][0]).toBe("spider");
  });
});
