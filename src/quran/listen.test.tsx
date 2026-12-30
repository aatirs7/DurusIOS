import { act, fireEvent, render, screen } from "@testing-library/react-native";

import SurahReader from "@/app/surah/[n]";
import { getRecitation, stopRecitation } from "@/lib/recitation";
import { DEFAULT_LOOK, usePrefs } from "@/state/prefs";

import raw from "./__fixtures__/qf-verses-1.json";
import { rowDraws } from "@/components/ReaderRow";
import { listen } from "./listen";
import { surahForDisplay } from "./text";
import { normalizeVerse, type QfChapter, type RawVerse } from "./qf";

/*
  Listening in the reader: the surah recited ayah after ayah, the ayah lit,
  a small player to pause and stop, and the long-press zoom's speaker as a
  play and pause switch on the same recitation. The audio module is faked;
  each "ayah ends" is called by hand.
*/

const verses = (raw as unknown as { verses: RawVerse[] }).verses;
const mockChapter: QfChapter = {
  surah: 1,
  translationId: 85,
  translationName: null,
  reciterId: 7,
  ayahs: verses.map((v) => {
    const a = normalizeVerse(v, null);
    return { ...a, audio: { url: `https://verses.test/${a.key}.mp3`, segments: [] } };
  }),
  footnotes: {},
  fetchedAt: Date.now(),
  env: "prelive",
};

const mockSound = { played: [] as string[], onEnd: null as null | (() => void) };
jest.mock("@/lib/wordAudio", () => ({
  canPlayWordAudio: () => true,
  playAudio: jest.fn(() => true),
  playWordAudio: jest.fn(() => true),
  playClip: jest.fn(() => true),
  prepareSound: jest.fn(),
  playThen: jest.fn((url: string, onEnd: () => void) => {
    mockSound.played.push(url);
    mockSound.onEnd = onEnd;
    return true;
  }),
  pauseAudio: jest.fn(),
  resumeAudio: jest.fn(() => true),
  stopAudio: jest.fn(),
  seekAudio: jest.fn(),
  setAudioRate: jest.fn(),
  stopAudioAt: jest.fn(),
  endAudioLoop: jest.fn(),
  setMicOpen: jest.fn(),
}));
jest.mock("@/quran/remote", () => ({
  quranApiConfigured: () => true,
  getQuran: jest.fn(async () => ({
    voices: [
      { id: "en", language: "English", credit: "", base: "https://spoken.test/en/" },
      { id: "ur", language: "Urdu", credit: "", base: "https://spoken.test/ur/" },
    ],
  })),
  loadChapter: jest.fn(async () => mockChapter),
  loadVerseTranslations: jest.fn(async () => ({})),
  prefetchChapters: jest.fn(async () => undefined),
  chapterFromDisk: jest.fn(async () => mockChapter),
  onChapterRefreshed: jest.fn(),
  surahAudio: jest.fn(async () => null),
  ayahAudioUrl: jest.fn(async (key: string) => `https://streamed.test/${key}.mp3`),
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

const wordAudio = jest.requireMock("@/lib/wordAudio") as Record<string, jest.Mock>;
const flush = () => act(async () => {});

beforeEach(() => {
  mockSound.played = [];
  mockSound.onEnd = null;
  Object.values(wordAudio).forEach((f) => typeof f === "function" && "mockClear" in f && f.mockClear());
});
afterEach(() => {
  stopRecitation();
  usePrefs.setState({ readerView: "arabic", reader: DEFAULT_LOOK, listenSpeed: undefined });
});

it("a play button on each ayah plays from it on to the next, and is a pause while it plays", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText("Play ayah 2"));
  await flush();
  expect(mockSound.played).toEqual(["https://verses.test/1:2.mp3"]);
  expect(screen.getByLabelText("Pause ayah 2")).toBeTruthy();
  expect(screen.getByLabelText("Play ayah 3")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Pause ayah 2"));
  expect(wordAudio.pauseAudio).toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText("Play ayah 2"));
  expect(wordAudio.resumeAudio).toHaveBeenCalled();
  await act(async () => mockSound.onEnd?.());
  await flush();
  expect(mockSound.played).toEqual(["https://verses.test/1:2.mp3", expect.stringContaining("/1:3.mp3")]);
  expect(screen.getByLabelText("Play ayah 2")).toBeTruthy();
  expect(screen.getByLabelText("Pause ayah 3")).toBeTruthy();
});

it("an ayah put on repeat stays on it", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText("Play ayah 2"));
  await flush();
  listen("loop", 1, 2, 2, { translationId: 20, reciterId: 7 });
  await flush();
  await act(async () => mockSound.onEnd?.());
  await flush();
  expect(mockSound.played).not.toContain("https://verses.test/1:3.mp3");
});

it("ayah 1's own play button has no basmala before it; Listen does", async () => {
  listen("surah", 112, 1, 4, { translationId: 20, reciterId: 7, bare: true });
  expect(getRecitation()).toMatchObject({ mode: "surah", ayah: 1 });
  listen("surah", 112, 1, 4, { translationId: 20, reciterId: 7 });
  expect(getRecitation()).toMatchObject({ mode: "surah", ayah: 0 });
  await flush();
});

it("the speed goes round at a tap, is kept, and changes what is playing at once", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText("Speed 1x. Change the speed"));
  expect(usePrefs.getState().listenSpeed).toBe(1.25);
  await fireEvent.press(screen.getByLabelText("Listen to the surah"));
  await flush();
  expect(wordAudio.playThen.mock.calls.at(-1)?.[3]).toMatchObject({ rate: 1.25 });
  /* In the header and in the player's pill. */
  expect(screen.getAllByLabelText("Speed 1.25x. Change the speed")).toHaveLength(2);
  await fireEvent.press(screen.getAllByLabelText("Speed 1.25x. Change the speed")[1]);
  expect(usePrefs.getState().listenSpeed).toBe(1.5);
  expect(wordAudio.setAudioRate).toHaveBeenLastCalledWith(1.5);
});

it("the translation goes round in the player: Arabic alone, then English, then Urdu when it is turned on, and nothing begins again", async () => {
  await render(<SurahReader />);
  await flush();
  /* Nowhere until something is playing. */
  expect(screen.queryByLabelText(/^Spoken translation/)).toBeNull();
  await fireEvent.press(screen.getByLabelText("Listen to the surah"));
  await flush();
  await act(async () => mockSound.onEnd?.());
  await flush();
  expect(mockSound.played.at(-1)).toBe("https://verses.test/1:2.mp3");
  const settle = () => act(async () => new Promise((r) => setTimeout(r, 600)));

  const button = () => screen.getByLabelText(/^Spoken translation/);
  expect(button().props.accessibilityState.selected).toBe(false);
  await fireEvent.press(button());
  expect(usePrefs.getState().spoken).toBe("en");
  expect(button().props.accessibilityState.selected).toBe(true);
  const before = mockSound.played.length;
  await settle();
  await flush();
  expect(mockSound.played.length).toBe(before);
  await act(async () => mockSound.onEnd?.());
  await flush();
  expect(mockSound.played.at(-1)).toBe("https://spoken.test/en/001002.mp3");

  /* Urdu is not offered until it is turned on in Settings. */
  expect(screen.getByLabelText("Spoken translation: English. Turn off")).toBeTruthy();
  await act(async () => usePrefs.getState().setUrduVoice(true));

  /* While it is being said: Urdu says it instead, and off goes on to the next ayah at once. */
  const then = mockSound.played.length;
  expect(screen.getByText("Translation EN")).toBeTruthy();
  await fireEvent.press(button());
  await flush();
  expect(screen.getByText("Translation UR")).toBeTruthy();
  await fireEvent.press(button());
  await flush();
  expect(usePrefs.getState().spoken).toBeUndefined();
  await settle();
  await flush();
  expect(mockSound.played.slice(then)).toEqual(["https://spoken.test/ur/001002.mp3", expect.stringContaining("/1:3.mp3")]);
  /* Turned off while it speaks: it stops being the voice. */
  usePrefs.getState().setSpoken("ur");
  usePrefs.getState().setUrduVoice(false);
  expect(usePrefs.getState().spoken).toBeUndefined();
});

it("the reciter's name under the title opens the list, and a name chosen there is kept", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText(/^Recitation by Mishari/));
  await fireEvent.press(screen.getByText("Yasser al-Dosari"));
  expect(usePrefs.getState().reciterId).toBe(174);
  await act(async () => usePrefs.setState({ reciterId: 7 }));
  await flush();
});

it("each ayah has its number in English", async () => {
  await render(<SurahReader />);
  await flush();
  expect(screen.getByText("2")).toBeTruthy();
  /* A tap on it opens the surah's numbers, on that one; a number goes there. */
  await fireEvent.press(screen.getByLabelText("Ayah number 2. Go to another ayah"));
  expect(screen.getByLabelText("Go to ayah 2").props.accessibilityState.selected).toBe(true);
  await fireEvent.press(screen.getByLabelText("Go to ayah 7"));
  expect(screen.queryByLabelText("Go to ayah 7")).toBeNull();
});

it("playing from an ayah has the player too, says the translation chosen there, and goes on", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText("Play ayah 2"));
  await flush();
  expect(screen.getByText("Listening, 1:2")).toBeTruthy();
  const before = mockSound.played.length;
  await fireEvent.press(screen.getByLabelText(/^Spoken translation/));
  await act(async () => new Promise((r) => setTimeout(r, 600)));
  await flush();
  expect(mockSound.played.length).toBe(before);
  await act(async () => mockSound.onEnd?.());
  await flush();
  expect(mockSound.played.at(-1)).toBe("https://spoken.test/en/001002.mp3");
  await act(async () => mockSound.onEnd?.());
  await flush();
  expect(screen.getByText("Listening, 1:3")).toBeTruthy();
  usePrefs.setState({ spoken: undefined });
});

it("the written translation is the one being spoken, and the reader's own is kept", async () => {
  const { chooseTranslation } = jest.requireActual("./written") as typeof import("./written");
  const { loadChapter } = jest.requireMock("@/quran/remote") as { loadChapter: jest.Mock };
  usePrefs.setState({ translationId: 85, spoken: undefined });
  await render(<SurahReader />);
  await flush();
  expect(loadChapter.mock.calls.at(-1)?.[1]).toBe(85);
  await act(async () => usePrefs.getState().setSpoken("en"));
  await flush();
  expect(loadChapter.mock.calls.at(-1)?.[1]).toBe(20);
  expect(usePrefs.getState().translationId).toBe(85);
  /* Another chosen by hand turns the voice off. */
  await act(async () => chooseTranslation(19));
  expect(usePrefs.getState()).toMatchObject({ translationId: 19, spoken: undefined });
  usePrefs.setState({ translationId: 20 });
});

it("plays the surah ayah after ayah, with a small player to pause and stop", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText("Listen to the surah"));
  await flush();
  expect(mockSound.played).toEqual(["https://verses.test/1:1.mp3"]);
  expect(screen.getByText("Listening, 1:1")).toBeTruthy();
  /* The recitation credit shows while it plays. */
  expect(screen.getByText(/^Recitation by /)).toBeTruthy();

  /* The ayah ends: on to the next. */
  await act(async () => mockSound.onEnd?.());
  await flush();
  expect(mockSound.played.at(-1)).toBe("https://verses.test/1:2.mp3");
  expect(screen.getByText("Listening, 1:2")).toBeTruthy();

  await fireEvent.press(screen.getByLabelText("Pause"));
  expect(wordAudio.pauseAudio).toHaveBeenCalled();
  expect(screen.getByText("Paused, 1:2")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Play"));
  await flush();
  expect(wordAudio.resumeAudio).toHaveBeenCalled();
  expect(screen.getByText("Listening, 1:2")).toBeTruthy();

  await fireEvent.press(screen.getAllByLabelText("Stop listening").at(-1)!);
  expect(screen.queryByText(/^Listening, /)).toBeNull();
  expect(screen.getByLabelText("Listen to the surah")).toBeTruthy();
});

it("a loop button on each ayah repeats it, and stops it", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText("Repeat ayah 2"));
  await flush();
  expect(mockSound.played).toEqual(["https://verses.test/1:2.mp3"]);
  expect(wordAudio.playThen.mock.calls.at(-1)?.[3]).toEqual({ loop: true, rate: 1 });
  expect(screen.getByText("Repeating, 1:2")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Stop repeating ayah 2"));
  expect(screen.queryByText(/^Repeating, /)).toBeNull();
});

it("the repeating pill opens a choice of ayahs, and repeats the run round and round", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText("Repeat ayah 2"));
  await flush();
  await fireEvent.press(screen.getByLabelText("Choose the ayahs to repeat"));
  /* The first tap is one end, the second the other, either way round. */
  expect(screen.getByTestId("wheel-From")).toBeTruthy();
  /* Turned past each other: the smaller is the start. */
  await fireEvent.scroll(screen.getByTestId("wheel-To"), { nativeEvent: { contentOffset: { x: 0, y: 0 }, contentSize: { width: 100, height: 500 }, layoutMeasurement: { width: 100, height: 220 } } });
  await fireEvent.press(screen.getByLabelText("Repeat ayahs 1 to 2"));
  await flush();
  expect(screen.getByText("Repeating, 1:1-2")).toBeTruthy();
  expect(mockSound.played.at(-1)).toBe("https://verses.test/1:1.mp3");
  await act(async () => mockSound.onEnd?.());
  await flush();
  expect(mockSound.played.at(-1)).toBe("https://verses.test/1:2.mp3");
  await act(async () => mockSound.onEnd?.());
  await flush();
  expect(mockSound.played.at(-1)).toBe("https://verses.test/1:1.mp3");
  /* Any ayah of the run stops it. */
  await fireEvent.press(screen.getByLabelText("Stop repeating ayah 2"));
  expect(screen.queryByText(/^Repeating, /)).toBeNull();
});

it("lights only the word being recited, and draws no row again for it", async () => {
  const audio = mockChapter.ayahs[1].audio!;
  const was = audio.segments;
  audio.segments = mockChapter.ayahs[1].words.map((_, i) => [i, i + 1, i * 500, (i + 1) * 500]);
  await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText("Repeat ayah 2"));
  await flush();
  const { onTime } = wordAudio.playThen.mock.calls.at(-1)![3];
  const words = surahForDisplay(1).ayahs[1].split(" ");
  expect(screen.getByTestId("heard-word")).toHaveTextContent(words[0]);
  rowDraws.n = 0;
  await act(async () => onTime(600));
  expect(screen.getAllByTestId("heard-word")).toHaveLength(1);
  expect(screen.getByTestId("heard-word")).toHaveTextContent(words[1]);
  expect(rowDraws.n).toBe(0);
  /* The same on the flowing page. */
  await act(async () => usePrefs.getState().setReader({ layout: "flow" }));
  await act(async () => void (await new Promise((r) => setTimeout(r, 250))));
  expect(screen.queryByLabelText("Ayah 2")).toBeNull();
  expect(screen.getByTestId("heard-word")).toHaveTextContent(words[1]);
  await act(async () => onTime(1100));
  expect(screen.getByTestId("heard-word")).toHaveTextContent(words[2]);
  audio.segments = was;
});

it("stops when the reader closes", async () => {
  const view = await render(<SurahReader />);
  await flush();
  await fireEvent.press(screen.getByLabelText("Listen to the surah"));
  await flush();
  wordAudio.stopAudio.mockClear();
  await act(async () => view.unmount());
  expect(wordAudio.stopAudio).toHaveBeenCalled();
});

it("the zoom's speaker plays and pauses its ayah, and closing the zoom stops it", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent(screen.getByLabelText("Ayah 2"), "longPress");
  await flush();
  await fireEvent.press(screen.getByLabelText("Play the ayah"));
  await flush();
  expect(mockSound.played).toEqual(["https://verses.test/1:2.mp3"]);
  await fireEvent.press(screen.getByLabelText("Pause the ayah"));
  expect(wordAudio.pauseAudio).toHaveBeenCalled();
  expect(screen.getByLabelText("Carry on playing the ayah")).toBeTruthy();
  wordAudio.stopAudio.mockClear();
  await act(async () => {
    fireEvent.press(screen.getAllByLabelText("Close").at(-1)!);
  });
  expect(wordAudio.stopAudio).toHaveBeenCalled();
});

it("plays a long-pressed ayah in its card, which stays open, with speed and repeat beside it", async () => {
  await render(<SurahReader />);
  await flush();
  await fireEvent(screen.getByLabelText("Ayah 2"), "longPress");
  await flush();
  expect(screen.queryByLabelText("Listen to the surah from this ayah")).toBeNull();
  expect(screen.getAllByLabelText(/Change the speed/).length).toBeGreaterThan(1);
  expect(screen.getByLabelText("Repeat the ayah")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Play the ayah"));
  await flush();
  expect(mockSound.played).toEqual(["https://verses.test/1:2.mp3"]);
  /* Still open: its own pause is there, and no surah run was started. */
  expect(screen.getByLabelText("Pause the ayah")).toBeTruthy();
  expect(screen.queryByText("Listening, 1:2")).toBeNull();
});
