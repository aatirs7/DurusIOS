import { viewAbout, type SurahAbout } from "./about";

/* Made up lines in the shape of the source: never Quran Foundation's own. */
const about = (sections: SurahAbout["sections"]): SurahAbout => ({ surah: 2, source: "", sections });

it("puts one sentence first and sorts the rest", () => {
  const v = viewAbout(about([
    { title: "Themes and purpose", items: [{ label: null, text: "It is about one thing (no. 4). Then it tells of another. And a third." }] },
    { title: "Context of Revelation", items: [{ label: "Era", text: "Early." }, { label: "Virtue", text: "Told here." }, { label: "Context", text: "A reason." }, { label: "Chronology", text: "It is counted as the 68th surah in the order of revelation." }] },
    { title: "Name and Ayah Count", items: [{ label: "Name", text: "A name." }, { label: "Virtue", text: "A virtue." }] },
    { title: "Surah Overview", items: [{ label: null, text: "Opening: what comes first. [1, 23]" }, { label: null, text: "Many places. [18–19, 74, 153, 189]" }, { label: null, text: "No place given." }] },
  ]), 60);
  expect(v.lead).toBe("It is about one thing (no. 4).");
  expect(v.rest).toBe("Then it tells of another. And a third.");
  expect(v.order).toBe(68);
  expect(v.story.map((x) => x.label)).toEqual(["Where", "Why", "When"]);
  expect(v.name.map((x) => x.label)).toEqual([null, "Virtue", "Virtue"]);
  expect(v.inside).toEqual([
    { head: "Opening", text: "what comes first.", ayahs: "1, 23", from: 1 },
    { head: null, text: "Many places.", ayahs: "18-19, 74, 153, 189", from: 18 },
    { head: null, text: "No place given.", ayahs: null, from: null },
  ]);
});
it("opens headings run into the paragraph before, and reads the order in words", () => {
  const v = viewAbout(about([{ title: "Themes and Purpose", items: [{ label: null, text: "One. Context of Revelation:" }, { label: "Time", text: "It is counted as the seventh surah. Surah Overview:" }, { label: null, text: "A step. [99]" }] }]), 7);
  expect(v.lead).toBe("One.");
  expect(v.order).toBe(7);
  /* An ayah the surah does not have is shown, not opened. */
  expect(v.inside).toEqual([{ head: null, text: "A step.", ayahs: "99", from: null }]);
});
