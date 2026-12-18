import { LRM, ltr, ltrRuns } from "./direction";
import { segmentRuns } from "./note";

const strip = (s: string) => s.split(LRM).join("");

describe("ltr", () => {
  it("opens a note that starts with Arabic on a left-to-right mark", () => {
    const out = ltr("إِنَّ and its sisters. Arabic has two sentence types.");
    expect(out.startsWith(`${LRM}إِنَّ${LRM} and its sisters.`)).toBe(true);
  });

  it("puts a mark after every Arabic run, so a comma between two words cannot join them", () => {
    expect(ltr("take a waw: أَبُوكَ, أَخُوكَ, but not here")).toBe(
      `${LRM}take a waw: أَبُوكَ${LRM}, أَخُوكَ${LRM}, but not here`,
    );
  });

  it("closes an Arabic word at the very end", () => {
    expect(ltr("is followed by مِنْ").endsWith(`مِنْ${LRM}`)).toBe(true);
  });

  it("changes nothing but the marks", () => {
    const note = "nominal (الجُمْلَةُ الاسْمِيَّةُ, starts with a noun) and verbal (الجُمْلَةُ الفِعْلِيَّةُ, starts with a verb).";
    expect(strip(ltr(note))).toBe(note);
  });

  it("leaves text with no Arabic alone", () => {
    expect(ltr("Plain English.")).toBe("Plain English.");
  });

  it("does not stack marks when run twice", () => {
    const once = ltr("هٰذَا \"this\". Then أ at the front.");
    expect(ltr(once)).toBe(once);
  });
});

describe("ltrRuns", () => {
  it("keeps every Arabic run intact and in the written order", () => {
    const note = "كِتَابُكَ your book, كِتَابُهُ his, كِتَابُهَا her.";
    const arabic = (runs: { arabic: boolean; text: string }[]) => runs.filter((r) => r.arabic).map((r) => r.text);
    expect(arabic(ltrRuns(note))).toEqual(arabic(segmentRuns(note)));
    expect(arabic(ltrRuns(note))).toEqual(["كِتَابُكَ", "كِتَابُهُ", "كِتَابُهَا"]);
  });

  it("never puts a mark inside an Arabic run", () => {
    for (const run of ltrRuns("ذَهَبَ بِلَالٌ is Bilal went, قَالَ يَقُولُ too")) {
      if (run.arabic) expect(run.text.includes(LRM)).toBe(false);
    }
  });

  it("the first run is Latin and starts with the mark, the run after Arabic too", () => {
    const runs = ltrRuns("لَيْسَ, is not");
    expect(runs[0]).toEqual({ arabic: false, text: LRM });
    expect(runs[1].arabic).toBe(true);
    expect(runs[2].text.startsWith(LRM)).toBe(true);
  });
});
