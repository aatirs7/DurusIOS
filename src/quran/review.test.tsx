import { act, fireEvent, render, screen } from "@testing-library/react-native";

import SurahReader from "@/app/surah/[n]";

/*
  Reciting along in the reader: a word to check is counted under its ayah,
  and stays marked on the page after Stop until Done. The recitation engine
  is faked; its marks are what the checker would have confirmed.
*/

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
  quranApiConfigured: () => false,
  loadChapter: jest.fn(async () => null),
  loadVerseTranslations: jest.fn(async () => ({})),
  prefetchChapters: jest.fn(async () => undefined),
  chapterFromDisk: jest.fn(async () => null),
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

it("counts a word to check under its ayah, and keeps it marked after Stop until Done", async () => {
  await render(<SurahReader />);
  await act(async () => {});
  await fireEvent.press(screen.getByLabelText("Recite along"));
  await act(async () => {});
  expect(screen.getByText("1 word to check")).toBeTruthy();
  expect(screen.getByText("1 to check")).toBeTruthy();

  await fireEvent.press(screen.getByLabelText("Stop reciting along"));
  await act(async () => {});
  expect(mockFollow.stop).toHaveBeenCalled();
  expect(screen.getByText("1 word to check")).toBeTruthy();
  expect(screen.getByText("1 to check, marked in the page")).toBeTruthy();

  await fireEvent.press(screen.getByLabelText("Done checking"));
  expect(screen.queryByText("1 word to check")).toBeNull();
});
