import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Share } from "react-native";

import Mushaf from "@/app/mushaf";
import { savePng } from "@/components/Picture";
import { getRecitation, stopRecitation } from "@/lib/recitation";
import { usePrefs } from "@/state/prefs";

import fixture from "./__fixtures__/mushaf-pages.json";

/* Listening on the mushaf pages (owner, 17 Dec): the word lit, the surah after it, and a picture of the page. */
const mockSound = { played: [] as string[], onEnd: null as null | (() => void), onTime: null as null | ((ms: number) => void) };
jest.mock("@/lib/wordAudio", () => ({
  canPlayWordAudio: () => true,
  prepareSound: jest.fn(),
  playThen: jest.fn((url: string, onEnd: () => void, _owner: unknown, o?: { onTime?: (ms: number) => void }) => {
    mockSound.played.push(url);
    mockSound.onEnd = onEnd;
    mockSound.onTime = o?.onTime ?? null;
    return true;
  }),
  pauseAudio: jest.fn(),
  resumeAudio: jest.fn(() => true),
  stopAudio: jest.fn(),
  seekAudio: jest.fn(),
  setMicOpen: jest.fn(),
}));
const mockPage = (fixture as Record<string, string[]>)["604"];
jest.mock("@/quran/remote", () => ({
  ...jest.requireActual("@/quran/remote"),
  quranApiConfigured: () => true,
  getQuran: jest.fn(async (path: string) => {
    if (path !== "mushaf/13") throw new Error("offline");
    return { from: 601, pages: [1, 2, 3, 4].map((i) => (i === 4 ? mockPage : Array.from({ length: 15 }, () => ""))) };
  }),
  loadChapter: jest.fn(async () => {
    throw new Error("offline");
  }),
  ayahAudioUrl: jest.fn(async (k: string, r: number) => `https://ayah.test/${r}/${k}.mp3`),
  surahAudio: jest.fn(async (s: number, r: number) => ({
    url: `https://whole.test/${r}/${s}.mp3`,
    starts: s === 112 ? [0, 4000, 6000, 8000] : [0, 1000, 2000, 3000, 4000],
    seek: true,
    words: s === 112 ? [[1, 0, 500, 2, 500, 1000, 3, 1000, 2000, 4, 2000, 4000]] : [],
  })),
}));
jest.mock("@/theme/lazyFonts", () => ({ ...jest.requireActual("@/theme/lazyFonts"), useFontsReady: () => true }));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ page: "604", surah: "112" }),
  useFocusEffect: () => {},
}));
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
afterEach(() => act(async () => stopRecitation()));

it("plays from the page's first ayah in the chosen voice, lights each word, and goes on into the next surah", async () => {
  usePrefs.setState({ reciterId: 6 });
  mockSound.played.length = 0;
  await render(<Mushaf />);
  await settle();
  await fireEvent.press(screen.getByLabelText("Listen from this page"));
  await settle();
  /* The basmala over the surah, then the surah's one recording. */
  expect(mockSound.played).toEqual(["https://ayah.test/6/1:1.mp3"]);
  expect(screen.queryByLabelText("Recite along")).toBeNull();
  await act(async () => mockSound.onEnd?.());
  await settle();
  expect(mockSound.played[1]).toBe("https://whole.test/6/112.mp3");
  await act(async () => mockSound.onTime?.(1500));
  expect(screen.getAllByTestId("word-now")).toHaveLength(1);
  expect(getRecitation()).toMatchObject({ surah: 112, ayah: 1 });
  await act(async () => mockSound.onEnd?.());
  await settle();
  expect(getRecitation()).toMatchObject({ surah: 113, ayah: 0 });
  await fireEvent.press(screen.getByLabelText("Stop listening"));
  expect(getRecitation()).toBeNull();
  expect(screen.getByLabelText("Listen from this page")).toBeTruthy();
  usePrefs.setState({ reciterId: 7 });
});

it("leaving stops a surah the reader underneath is not on", async () => {
  const view = await render(<Mushaf />);
  await settle();
  await fireEvent.press(screen.getByLabelText("Listen from this page"));
  await settle();
  await act(async () => mockSound.onEnd?.());
  await settle();
  await act(async () => mockSound.onEnd?.());
  await settle();
  expect(getRecitation()?.surah).toBe(113);
  await view.unmount();
  expect(getRecitation()).toBeNull();
});

it("a picture that comes back empty is not shared", async () => {
  const sent = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" });
  expect(savePng("", "x")).toBeNull();
  expect(savePng(undefined, "x")).toBeNull();
  await render(<Mushaf />);
  await settle();
  await fireEvent.press(screen.getByLabelText("Share this page as a picture"));
  expect(screen.getByTestId("picture", { includeHiddenElements: true })).toBeTruthy();
  expect(sent).not.toHaveBeenCalled();
});
