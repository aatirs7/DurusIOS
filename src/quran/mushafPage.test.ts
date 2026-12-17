import { lineFont, pageSize } from "./mushafFit";
import { BASMALA, greyMerged, mushafRows, plain, runs, surahWords } from "./mushafPage";
import { pageLines, withRules, type RawMushafWord } from "../../server/mushaf";

import fixture from "./__fixtures__/mushaf-pages.json";

/* Real pages from the server: 1, 2, 50, 76, 77, 187, 300, 604. */
const pages = fixture as Record<string, string[]>;
const kinds = (p: number) => mushafRows(p, pages[p]).map((r) => (r.kind === "title" ? `title ${r.surah}` : r.kind));

describe("the printed mushaf's rows", () => {
  it("puts titles and basmalas on the lines the print leaves for them", () => {
    expect(kinds(50).slice(0, 3)).toEqual(["title 3", "basmala", "line"]);
    /* An-Nahl ends on 76's line 14 and the next surah's title is at its foot, its basmala tops 77. */
    expect(kinds(76).at(-1)).toBe("title 4");
    expect(kinds(77)[0]).toBe("basmala");
    /* At-Tawbah has no basmala; Al-Faatiha's is its first ayah. */
    expect(kinds(187).slice(0, 2)).toEqual(["title 9", "line"]);
    expect(kinds(1)).toEqual(["title 1", ...Array(7).fill("line")]);
    expect(kinds(2)).toEqual(["title 2", "basmala", ...Array(6).fill("line")]);
    expect(kinds(300)).toEqual(Array(15).fill("line"));
    expect(kinds(604).filter((k) => k.startsWith("title"))).toEqual(["title 112", "title 113", "title 114"]);
  });

  it("knows each word's ayah, and shows nothing if the ayahs do not add up", () => {
    const rows = mushafRows(1, pages[1]);
    const ends = rows.flatMap((r) => (r.kind === "line" ? r.words.filter((w) => w.end).map((w) => w.ayah) : []));
    expect(ends).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(mushafRows(2, pages[1])).toEqual([]);
  });

  it("uses the mushaf's own basmala, letter for letter", () => {
    const first = mushafRows(1, pages[1])[1];
    expect(first.kind === "line" && first.words.filter((w) => !w.end).map((w) => plain(w.text)).join(" ")).toBe(BASMALA);
  });

  it("every line fits: its words and the least space between them are never wider than the page", () => {
    const size = pageSize(393, 650);
    for (const p of Object.keys(pages))
      for (const r of mushafRows(Number(p), pages[p]))
        if (r.kind === "line") {
          expect(r.ems).toBeGreaterThan(0);
          const font = lineFont(size, r.ems, r.words.length);
          expect(font * (r.ems + 0.18 * (r.words.length - 1))).toBeLessThanOrEqual(size.text);
        }
  });
});

it("a page fits the room between the bars on every phone, so it never has to scroll", () => {
  /* Width, and the height left by the bars: iPhone SE, 13 mini, 16, 16 Pro Max. */
  for (const [w, room] of [[375, 530], [375, 610], [393, 645], [440, 745]]) {
    const z = pageSize(w, room);
    expect(z.height).toBeLessThanOrEqual(room);
    expect(z.text).toBeLessThanOrEqual(w);
    expect(z.font).toBeGreaterThan(15);
  }
});

describe("tajweed marks", () => {
  it("wrap letters and never change them", () => {
    const word = "وَلَقَدۡ";
    const out = withRules(word, "وَلَقَ<rule class=qalaqah>دۡ</rule>");
    expect(out).toBe("وَلَقَ{qدۡ}");
    expect(plain(out)).toBe(word);
    expect(runs(out)).toEqual([
      { text: "وَلَقَ", rule: null },
      { text: "دۡ", rule: "q" },
    ]);
  });
  it("leave a word plain when its letters do not match, rather than guess", () => {
    expect(withRules("يُسَاقُونَ", "كَأَ<rule class=ghunnah>نّ</rule>َمَا")).toBe("يُسَاقُونَ");
  });
  it("a page's words go to their lines, ayah ends bare", () => {
    const w = (line_number: number, text_qpc_hafs: string, char_type_name = "word"): RawMushafWord => ({ line_number, text_qpc_hafs, char_type_name, text_uthmani_tajweed: null });
    const lines = pageLines([w(3, "الٓمٓ"), w(3, "١", "end"), w(4, "ٱللَّهُ")]);
    expect(lines).toHaveLength(15);
    expect(lines.slice(0, 4)).toEqual(["", "", "الٓمٓ|١", "ٱللَّهُ"]);
  });
});

it("colours a merged noon as the printed Tajweed Quran does: grey, and the words never change", () => {
  /* Into a yaa, on the same line and over the end of one; not before a letter that only hides it. */
  const lines = ["\u0641\u0645{g\u0646}|{g\u064A}\u0639", "\u0645{g\u0646}", "{g\u0648}\u0627|\u0645{g\u0646}|{g\u0641}"];
  const out = greyMerged(lines);
  expect(out).toEqual(["\u0641\u0645{s\u0646}|{g\u064A}\u0639", "\u0645{s\u0646}", lines[2]]);
  expect(out.map(plain)).toEqual(lines.map(plain));
  /* With no hum: the noon is grey, the laam is heard and stays plain. */
  expect(runs("{w\u0646}")[0].rule).toBe("s");
  expect(runs("{w\u0644\u0651\u064E}")[0].rule).toBeNull();
});

it("puts a surah's words together for the flowing page, each ayah with its own", () => {
  const ikhlas = surahWords(112, (p) => pages[p])!;
  expect(ikhlas.map((a) => a.length)).toEqual([4, 2, 4, 5]);
  expect(surahWords(1, (p) => pages[p])!.map((a) => a.length)).toEqual([4, 4, 2, 3, 4, 3, 9]);
  /* A page not here yet: nothing, rather than part of a surah. */
  expect(surahWords(2, (p) => pages[p])).toBeNull();
});
