import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { TranslationLine } from "@/components/QuranLayers";

import { followOf, litFor, litWords } from "./follow";
import { TRANSLATIONS } from "./qf";
import { SURAHS } from "./tanzil";
import { surahForDisplay } from "./text";

let mockSaid: number | undefined;
let mockSpeaking = false;
const mockAt = jest.fn();
jest.mock("@/lib/recitation", () => ({
  useRecitedWord: (s: number, a: number) => {
    mockAt(s, a);
    return mockSaid;
  },
  useSpeaking: () => mockSpeaking,
}));

/* The four ayahs where Quran Foundation counts the words differently are never lit word by word (timesFor). */
const OTHER_COUNT = new Set(["2:181", "8:6", "13:37", "37:130"]);

it("every ayah of every translation points only at words that ayah has", () => {
  for (const { id } of TRANSLATIONS) {
    const file = jest.requireActual<{ ayahs: string[] }>(`../../assets/quran/follow-${id}.json`).ayahs;
    expect(file).toHaveLength(6236);
    let g = 0;
    for (const m of SURAHS) {
      const { ayahs } = surahForDisplay(m.n);
      for (let a = 1; a <= m.ayahs; a++, g++) {
        if (OTHER_COUNT.has(`${m.n}:${a}`)) continue;
        const f = followOf(id, m.n, a, file[g].length)!;
        if (Math.min(...f) < 1 || Math.max(...f) > ayahs[a - 1].split(" ").length) throw new Error(`${id} ${m.n}:${a}`);
      }
    }
  }
});

it("a word with no English of its own keeps the one before it lit", () => {
  expect([1, 2, 3, 4, 5].map((w) => litFor([2, 2, 4, 1 + 3], w))).toEqual([2, 2, 2, 4, 4]);
});

it("a changed wording is not lit at all", () => {
  expect(followOf(20, 1, 1, 11)).toHaveLength(11);
  expect(followOf(20, 1, 1, 10)).toBeNull();
});

/* Eleven words, in the shape the basmala's English has: our own stand-ins, with a footnote on one. */
const ayah = { key: "1:1", words: [], audio: null, translation: [{ text: "w1 w2 w3 w4 w5" }, { text: " w6 w7 w8 w9something" }, { footnote: 3, mark: "1" }, { text: " w10 w11" }] };
const colors = { ink: "k", soft: "s", rule: "r", accent: "a" };
const lit = () => screen.queryAllByTestId("heard-english").map((x) => x.props.children);

it("lights the English of the word being said, and the footnote still opens", async () => {
  const open = jest.fn();
  const line = () => <TranslationLine ayah={ayah} colors={colors} onFootnote={open} heard={{ translationId: 20, lit: { color: "lit" } }} />;
  const f = followOf(20, 1, 1, 11)!;
  const r = await render(line());
  expect(lit()).toEqual([]);
  const names = "w1 w2 w3 w4 w5 w6 w7 w8 w9something w10 w11".split(" ");
  for (const w of [1, 2, 3, 4]) {
    mockSaid = w;
    await r.rerender(line());
    expect(lit().join(" ").split(/\s+/).filter(Boolean)).toEqual(names.filter((_, i) => f[i] === litFor(f, w)));
  }
  await act(async () => void fireEvent.press(screen.getByLabelText("Footnote 1")));
  expect(open).toHaveBeenCalledWith({ id: 3, mark: "1", key: "1:1" });
});

it("lights the whole translation while it is spoken aloud, and no Arabic word", async () => {
  mockSaid = 0;
  mockSpeaking = true;
  await render(<TranslationLine ayah={ayah} colors={colors} onFootnote={jest.fn()} heard={{ translationId: 20, lit: { color: "lit" } }} />);
  expect(lit().join(" ").split(/\s+/).filter(Boolean)).toHaveLength(11);
  mockSpeaking = false;
  mockSaid = undefined;
});

it("the basmala above a surah follows that surah's recitation", async () => {
  mockAt.mockClear();
  await render(<TranslationLine ayah={ayah} colors={colors} onFootnote={jest.fn()} heard={{ translationId: 20, lit: {}, at: [3, 0] }} />);
  expect(mockAt).toHaveBeenCalledWith(3, 0);
});

it("lights the words in between too, when they are few", () => {
  /* "and [spend] out of what": a hole of one. */
  expect([...litWords([6, 8, 6, 6, 6, 7], 6)]).toEqual([0, 1, 2, 3, 4]);
  /* Four or more apart: two places. */
  expect([...litWords([2, 3, 3, 4, 4, 2], 2)]).toEqual([0, 5]);
});
