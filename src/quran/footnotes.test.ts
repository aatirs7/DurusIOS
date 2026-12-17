import { follow, pointersIn } from "./footnotes";
import type { QfChapter, TranslationPart } from "./qf";
import { SURAHS } from "./tanzil";

const ref = (t: string) => pointersIn(t).map((p) => `${p.surah}:${p.ayah}${p.to > p.ayah ? `-${p.to}` : ""}${p.note ? " note" : ""}`);

describe("where a note points", () => {
  it("reads the ways translators write it", () => {
    expect(ref("See footnotes to 2:255.")).toEqual(["2:255 note"]);
    expect(ref("i.e., above it. See footnotes to 2:19 and 7:54.")).toEqual(["2:19 note", "7:54 note"]);
    expect(ref("Refer to footnote in 3: 173.")).toEqual(["3:173 note"]);
    expect(ref("See the footnote (B) of [6:61].")).toEqual(["6:61 note"]);
    expect(ref("Who was of the jinn. See 18:50.")).toEqual(["18:50"]);
    expect(ref("See also 65:1-7.")).toEqual(["65:1-5"]);
    expect(pointersIn("See footnote to verse 10.", 24)).toEqual([{ surah: 24, ayah: 10, to: 10, note: true }]);
  });
  it("leaves a note alone that points nowhere, or at no ayah", () => {
    expect(ref("These are among the fourteen opening letters.")).toEqual([]);
    expect(ref("It was at 4:30 in the morning.")).toEqual([]);
    expect(ref("See footnote to 200:1 and 2:999.")).toEqual([]);
  });
});

/* Ayahs with given translations; the rest empty. */
const chapter = (surah: number, ayahs: Record<number, TranslationPart[]>, footnotes: Record<number, string>): QfChapter =>
  ({ surah, footnotes, ayahs: Array.from({ length: SURAHS[surah - 1].ayahs }, (_, i) => ({ key: `${surah}:${i + 1}`, words: [], translation: ayahs[i + 1] ?? [], audio: null })) }) as unknown as QfChapter;

const BOOK: Record<number, QfChapter> = {
  2: chapter(2, { 19: [{ text: "from the sky" }, { footnote: 1, mark: "1" }], 29: [{ text: "the heaven" }, { footnote: 2, mark: "1" }, { text: " and it" }, { footnote: 3, mark: "2" }] }, { 1: "Test: what the sky is.", 2: "See footnote to 2:19.", 3: "See previous footnote." }),
  3: chapter(3, { 2: [{ text: "One" }, { footnote: 4, mark: "1" }] }, { 4: "See footnote to 2:29." }),
  18: chapter(18, { 50: [{ text: "He was of the jinn" }] }, {}),
};
const load = async (s: number) => BOOK[s];

it("follows a pointer, and a pointer it leads to, with each place named", async () => {
  const f = await follow({ id: 4, key: "3:2" }, "See footnote to 2:29.", load);
  expect(f.map((x) => x.where)).toEqual(["Al-Baqara 2:29", "Al-Baqara 2:19"]);
  expect(f[1].notes[0].text).toBe("Test: what the sky is.");
});
it("shows the ayah when that is what it points at, and the note before for 'previous'", async () => {
  expect(await follow({ id: 9, key: "15:31" }, "See 18:50.", load)).toEqual([{ where: "Al-Kahf 18:50", notes: [], verse: "He was of the jinn" }]);
  const f = await follow({ id: 3, key: "2:29" }, "See previous footnote.", load);
  expect(f[0].notes[0].text).toBe("See footnote to 2:19.");
});
