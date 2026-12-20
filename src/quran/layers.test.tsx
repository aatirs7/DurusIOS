import { act, fireEvent, render, screen } from "@testing-library/react-native";

import SurahReader from "@/app/surah/[n]";
import { footnoteParagraphs } from "@/components/QuranLayers";
import { DEFAULT_LOOK, usePrefs } from "@/state/prefs";

import raw from "./__fixtures__/qf-verses-1.json";
import { normalizeVerse, type QfChapter, type RawVerse } from "./qf";

/*
  The reader's Quran Foundation layers, driven by a real (trimmed) prelive
  response with the network faked. Only the two fixture ayahs carry layers.
*/

const verses = (raw as unknown as { verses: RawVerse[] }).verses;
const mockChapter: QfChapter = {
  surah: 1,
  translationId: 85,
  translationName: null,
  reciterId: 7,
  ayahs: verses.map((v, i) => {
    const a = normalizeVerse(v, null);
    return i === 1
      ? { ...a, translation: [{ text: "Praise belongs to God, Lord of the Worlds," }, { footnote: 9, mark: "1" }] }
      : a;
  }),
  footnotes: { 9: "A test footnote." },
  fetchedAt: Date.now(),
  env: "prelive",
};

jest.mock("@/quran/remote", () => ({
  quranApiConfigured: () => true,
  loadChapter: jest.fn(async () => mockChapter),
  loadVerseTranslations: jest.fn(async () => ({})),
  prefetchChapters: jest.fn(async () => undefined),
  chapterFromDisk: jest.fn(async () => mockChapter),
  surahAudio: jest.fn(async () => null),
  onChapterRefreshed: jest.fn(),
}));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useFocusEffect: () => {},
  useSegments: () => [],
  useRouter: () => ({ push: (to: string) => mockPush(to), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  /* A move within the reader, so the view each test sets is kept. */
  useLocalSearchParams: () => ({ n: "1", stay: "1" }),
  usePathname: () => "/surah/1",
}));
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

afterEach(() => usePrefs.setState({ readerView: "arabic", readerWords: false, cardHidden: [], reader: DEFAULT_LOOK }));

/* Its last word is the footnote's button, with the number raised on it. */
const LINE = "Praise belongs to God, Lord of the ";
/* The page fades out for 150 ms before it changes. */
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 250))));

it("the Translate button: translation, transliteration by word, meaning by word, and round again (owner, 17 Dec)", async () => {
  usePrefs.setState({ readerView: "translation" });
  await render(<SurahReader />);
  await act(async () => {});
  expect(screen.getByText(LINE)).toBeTruthy();
  expect(screen.queryByText("al-ḥamdu", { exact: false })).toBeNull();
  const word = mockChapter.ayahs[1].words[0];
  await fireEvent.press(screen.getByLabelText("Translation. Tap for transliteration under each word, with the translation"));
  await settle();
  expect(screen.getByText(LINE)).toBeTruthy();
  expect(screen.getByText(word.translit!)).toBeTruthy();
  expect(screen.queryByText(word.meaning!)).toBeNull();
  await fireEvent.press(screen.getByLabelText("Transliteration under each word, with the translation. Tap for meaning under each word"));
  await settle();
  expect(screen.queryByText(LINE)).toBeNull();
  expect(screen.queryByText(word.translit!)).toBeNull();
  expect(screen.getByText(word.meaning!)).toBeTruthy();
  /* Saved in words the App Store build knows. */
  expect(usePrefs.getState()).toMatchObject({ readerView: "translation", readerWords: true });
  /* Arabic alone is back at the end (owner, later that day). */
  await fireEvent.press(screen.getByLabelText("Meaning under each word. Tap for arabic only"));
  await settle();
  expect(screen.queryByText(LINE)).toBeNull();
  expect(screen.queryByText(word.meaning!)).toBeNull();
  await fireEvent.press(screen.getByLabelText("Arabic only. Tap for translation"));
  await settle();
  expect(screen.getByText(LINE)).toBeTruthy();
  expect(screen.queryByText(word.meaning!)).toBeNull();
});

it("the page button: the flowing page first even with the translation on, then the mushaf; Translate leaves it", async () => {
  usePrefs.setState({ readerView: "translation" });
  mockPush.mockClear();
  await render(<SurahReader />);
  await act(async () => {});
  await fireEvent.press(screen.getByLabelText("Ayah by ayah. Tap for the flowing page"));
  await settle();
  expect(usePrefs.getState().reader.layout).toBe("flow");
  expect(screen.queryByText(LINE)).toBeNull();
  expect(screen.queryByLabelText("Ayah 2")).toBeNull();
  expect(mockPush).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText("Flowing page. Tap for the mushaf pages"));
  /* Once the page has faded out: it turns into the mushaf where it is. */
  await act(async () => {
    await new Promise((r) => setTimeout(r, 200));
  });
  expect(mockPush).toHaveBeenCalledWith("/mushaf?page=1&surah=1");
  await fireEvent.press(screen.getByLabelText("Arabic only. Tap for translation"));
  await settle();
  expect(usePrefs.getState().reader.layout).toBe("ayah");
  expect(screen.getByText(LINE)).toBeTruthy();
});

it("everyone starts on the translation once, then keeps what they choose", () => {
  const merge = usePrefs.persist.getOptions().merge!;
  const now = usePrefs.getState();
  /* Saved by the App Store build, which opens on Arabic. */
  expect(merge({ readerView: "arabic", name: "A" }, now)).toMatchObject({ readerView: "translation", translationFirst: true, name: "A" });
  expect(merge({ readerView: "wordTranslation", readerLayers: ["wordTranslation", "translation"] }, now)).toMatchObject({ readerView: "translation" });
  /* A phone left on the flowing page starts on the translation too. */
  expect(merge({ readerView: "arabic", reader: { ...DEFAULT_LOOK, layout: "flow", font: "naskh" } }, now)).toMatchObject({ reader: { layout: "ayah", font: "naskh" } });
  expect(merge({ readerView: "arabic", translationFirst: true }, now)).toMatchObject({ readerView: "arabic" });
});

it("shows the translation with a tappable footnote", async () => {
  usePrefs.setState({ readerView: "translation" });
  await render(<SurahReader />);
  await act(async () => {});
  expect(screen.getByText(LINE)).toBeTruthy();
  expect(screen.getByText("Worlds,¹")).toBeTruthy();
  expect(screen.getByText("\u00B9")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Footnote 1"));
  expect(screen.getByText("A test footnote.")).toBeTruthy();
  /* On its own sheet, headed with the mark and the ayah it belongs to. */
  expect(screen.getByText("Footnote 1")).toBeTruthy();
  expect(screen.getByText(/ 1:2$/)).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByLabelText("Close the footnote"));
  });
  /* It slides away, then is gone. */
  await act(async () => {
    await new Promise((r) => setTimeout(r, 300));
  });
  expect(screen.queryByText("A test footnote.")).toBeNull();
});

it("splits a footnote into paragraphs only where it already breaks, never changing its words", () => {
  const text = "First line. Still the first, i.e. one sentence.\nSecond paragraph (2:255).\n\nThird.";
  const parts = footnoteParagraphs(text);
  expect(parts).toEqual(["First line. Still the first, i.e. one sentence.", "Second paragraph (2:255).", "Third."]);
  expect(parts.join("")).toBe(text.replace(/\n/g, ""));
  expect(footnoteParagraphs("One block, no breaks.")).toEqual(["One block, no breaks."]);
});

it("a tap steps that ayah on: translation, transliteration, meanings, and back", async () => {
  usePrefs.setState({ readerView: "arabic" });
  await render(<SurahReader />);
  await act(async () => {});
  const word = mockChapter.ayahs[1].words[0];
  const tap = () => fireEvent.press(screen.getByLabelText("Ayah 2"));
  await tap();
  expect(screen.getByText(LINE)).toBeTruthy();
  await tap();
  expect(screen.getByText(word.translit!)).toBeTruthy();
  expect(screen.getByText(LINE)).toBeTruthy();
  await tap();
  expect(screen.getByText(word.meaning!)).toBeTruthy();
  expect(screen.queryByText(LINE)).toBeNull();
  await tap();
  expect(screen.queryByText(word.meaning!)).toBeNull();
  expect(screen.queryByText(LINE)).toBeNull();
});

it("with the translation showing, taps go on from it and come back to it", async () => {
  usePrefs.setState({ readerView: "translation" });
  await render(<SurahReader />);
  await act(async () => {});
  const word = mockChapter.ayahs[1].words[0];
  const tap = () => fireEvent.press(screen.getByLabelText("Ayah 2"));
  await tap();
  expect(screen.getAllByText(LINE)).toHaveLength(1);
  expect(screen.getByText(word.translit!)).toBeTruthy();
  await tap();
  expect(screen.getByText(word.meaning!)).toBeTruthy();
  await tap();
  expect(screen.queryByText(LINE)).toBeNull();
  expect(screen.queryByText(word.meaning!)).toBeNull();
  await tap();
  expect(screen.getByText(LINE)).toBeTruthy();
});

it("the long-press card shows or hides each layer, and keeps the choice", async () => {
  await render(<SurahReader />);
  await act(async () => {});
  await fireEvent(screen.getByLabelText("Ayah 2"), "longPress");
  const word = mockChapter.ayahs[1].words[0];
  expect(screen.getByText(word.translit!)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Transliteration"));
  expect(screen.queryByText(word.translit!)).toBeNull();
  expect(screen.getByText(word.meaning!)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Word by word"));
  expect(screen.queryByText(word.meaning!)).toBeNull();
  await fireEvent.press(screen.getByLabelText("Translation"));
  expect(screen.queryByText(`${LINE}Worlds,`)).toBeNull();
  expect(usePrefs.getState().cardHidden).toEqual(["transliteration", "meanings", "translation"]);
  await fireEvent.press(screen.getByLabelText("Translation"));
  expect(screen.getByText(`${LINE}Worlds,`)).toBeTruthy();
});

it("zooms into an ayah on long press, then into a word", async () => {
  await render(<SurahReader />);
  await fireEvent(screen.getByLabelText("Ayah 2"), "longPress");
  await act(async () => {});
  expect(screen.getByText("Transliteration")).toBeTruthy();
  expect(screen.getByText("Praise belongs to God, Lord of the Worlds,")).toBeTruthy();
  const word = mockChapter.ayahs[1].words[0];
  await fireEvent.press(screen.getByLabelText(word.meaning!));
  expect(screen.getByText("Tap to go back to the ayah")).toBeTruthy();
  /* Already passed in the memorization test, so Memorized marks it at once. */
  const { useQuranStatus } = jest.requireActual("@/state/quranStatus");
  useQuranStatus.setState({ passed: [1] });
  await fireEvent.press(screen.getAllByText("Memorized")[0]);
  expect(useQuranStatus.getState().events.at(-1)).toMatchObject({ type: "ayah_status_set", index: 1, memorized: true });
});
