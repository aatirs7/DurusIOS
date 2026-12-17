import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { usePrefs } from "@/state/prefs";

import SurahReader from "@/app/surah/[n]";

/*
  Reciting along in the reader: a word to check is counted under its ayah,
  and stays marked on the page after Stop until Done. The recitation engine
  is faked; its marks are what the checker would have confirmed.
*/

const mockChapter = {
  ayahs: [1, 2, 3, 4, 5, 6, 7].map((a) => ({
    key: `1:${a}`,
    words: [{ position: 1, text: "\u0642", translit: "qa", meaning: "word", audio: null }],
    translation: [{ text: `Line ${a}` }],
    audio: null,
  })),
};
const mockFollow = {
  available: true,
  model: { kind: "ready" },
  phase: "idle",
  error: null,
  level: { value: 0 },
  tracker: "locked",
  word: { surah: 1, ayah: 2, word: 3 },
  heard: { "1:1": 999, "1:2": 3 },
  marks: [{ id: "m1", kind: "missed", at: { surah: 1, ayah: 2, word: 2 }, confirmed: true }],
  shownMarks: [{ id: "m1", kind: "missed", at: { surah: 1, ayah: 2, word: 2 }, confirmed: true }],
  start: jest.fn(async () => undefined),
  stop: jest.fn(async () => undefined),
  latest: () => ({ heard: { "1:2": 3 }, marks: [{ id: "m1", kind: "missed", at: { surah: 1, ayah: 2, word: 2 }, confirmed: true }] }),
};
jest.mock("@/recite/useRecite", () => ({
  useRecite: () => mockFollow,
  ayahKey: (w: { surah: number; ayah: number }) => `${w.surah}:${w.ayah}`,
}));
jest.mock("@/recite/native", () => ({ canRecite: () => true, canSpeak: () => false }));
jest.mock("@/quran/remote", () => ({
  quranApiConfigured: () => true,
  loadChapter: jest.fn(async () => mockChapter),
  loadVerseTranslations: jest.fn(async () => ({})),
  prefetchChapters: jest.fn(async () => undefined),
  chapterFromDisk: jest.fn(async () => mockChapter),
  surahAudio: jest.fn(async () => null),
  onChapterRefreshed: jest.fn(),
  ayahAudioUrl: jest.fn(async () => null),
}));
jest.mock("expo-router", () => ({
  useFocusEffect: () => {},
  useSegments: () => [],
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ n: "1" }),
  usePathname: () => "/surah/1",
}));
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

/* Owner, 17 Dec: reciting has two looks, the Arabic with its translation or the Arabic alone. Ayah 2 is the only one said here. */
it("with the page hidden, an ayah's translation comes only with the ayah, and one tap takes them all away", async () => {
  usePrefs.setState({ readerView: "translation", readerWords: false });
  await render(<SurahReader />);
  await act(async () => {});
  await fireEvent.press(screen.getByLabelText("Reveal: recite with the page hidden"));
  await act(async () => {});
  expect(screen.getByText("Line 2")).toBeTruthy();
  expect(screen.queryByText("Line 3")).toBeNull();
  expect(screen.getByText("Line 3", { includeHiddenElements: true })).toBeTruthy();
  /* A tap on an ayah shows nothing more. */
  await fireEvent.press(screen.getByLabelText("Ayah 2"));
  expect(screen.queryByText("word")).toBeNull();
  await fireEvent.press(screen.getByLabelText("Translation"));
  expect(screen.queryByText("Line 2", { includeHiddenElements: true })).toBeNull();
  await fireEvent.press(screen.getByLabelText("Translation"));
  expect(screen.getByText("Line 2")).toBeTruthy();
});
