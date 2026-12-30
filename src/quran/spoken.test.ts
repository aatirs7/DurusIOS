/*
  Which voices speak a translation is the server's to say, and with one chosen
  the surah goes ayah by ayah (owner, 28 Dec).
*/
const mockRemote = { voices: null as null | object[], asked: 0 };
const mockPlay = jest.fn();
jest.mock("@/lib/wordAudio", () => ({ canPlayWordAudio: () => true }));
jest.mock("@/lib/recitation", () => ({ ...jest.requireActual("@/lib/recitation"), playRecitation: (...a: unknown[]) => mockPlay(...a) }));
jest.mock("./offlineAudio", () => ({ localAudio: () => null, localSurah: () => null }));
jest.mock("./remote", () => ({
  quranApiConfigured: () => true,
  loadChapter: async () => null,
  surahAudio: async () => ({ url: "whole", seek: true, starts: [0, 3000, 5500, 8500], words: [[], [], [], []] }),
  ayahAudioUrl: async (key: string, r: number) => `${r}/${key}`,
  getQuran: async () => {
    mockRemote.asked++;
    if (!mockRemote.voices) throw new Error("offline");
    return { voices: mockRemote.voices };
  },
}));

import { usePrefs } from "@/state/prefs";

import { hearAyah, listen } from "./listen";
import { forgetSpoken, spokenUrl, spokenVoices, type SpokenVoice } from "./spoken";

const EN: SpokenVoice = { id: "en", language: "English", credit: "c", base: "https://a.test/en/" };
const MAHER = 159;
beforeEach(() => {
  forgetSpoken();
  mockPlay.mockClear();
  mockRemote.voices = [EN];
  mockRemote.asked = 0;
  usePrefs.setState({ spoken: "en" });
});
afterEach(() => usePrefs.setState({ spoken: undefined }));
const call = () => ({ source: mockPlay.mock.calls[0][4], extras: mockPlay.mock.calls[0][5] });

it("names a recording by surah and ayah, and only for ayahs there are", () => {
  expect(spokenUrl(EN, 2, 255)).toBe("https://a.test/en/002255.mp3");
  expect(spokenUrl(EN, 112, 5)).toBeNull();
  expect(spokenUrl(EN, 112, 0)).toBeNull();
});

it("asks once and keeps the answer, but not a failure", async () => {
  mockRemote.voices = null;
  expect(await spokenVoices()).toEqual([]);
  mockRemote.voices = [EN, { id: "bad", base: "http://x" }];
  expect(await spokenVoices()).toEqual([EN]);
  await spokenVoices();
  expect(mockRemote.asked).toBe(2);
});

it("with a voice chosen, leaves the one recording and says each translation", async () => {
  listen("surah", 112, 1, 4, { translationId: 20, reciterId: 7 });
  const { source, extras } = call();
  expect(await extras.aloud()).toBe(true);
  expect(await extras.after(2)).toBe("https://a.test/en/112002.mp3");
  expect(await source(2)).toBe("7/112:2");
});

it("a reciter with whole surahs only is played part by part, in the same voice", async () => {
  listen("surah", 112, 1, 4, { translationId: 20, reciterId: MAHER });
  expect(await call().source(2)).toMatchObject({ url: "whole", fromMs: 3000, toMs: 5300 });
  mockPlay.mockClear();
  hearAyah(112, 2, { translationId: 20, reciterId: MAHER });
  expect(await call().source(2)).toMatchObject({ url: "whole", fromMs: 3000 });
  expect(await call().extras.aloud()).toBe(true);
});

it("listens as before when it is off, or when the server offers no such voice", async () => {
  usePrefs.setState({ spoken: undefined });
  listen("surah", 112, 1, 4, { translationId: 20, reciterId: 7 });
  expect((await call().extras.whole()).url).toBe("whole");
  expect(await call().extras.aloud()).toBe(false);
  expect(await call().extras.after(1)).toBeNull();
  expect(mockRemote.asked).toBe(0);

  for (const voices of [[], null]) {
    forgetSpoken();
    mockPlay.mockClear();
    mockRemote.voices = voices;
    usePrefs.setState({ spoken: "en" });
    listen("surah", 112, 1, 4, { translationId: 20, reciterId: 7 });
    expect(await call().extras.aloud()).toBe(false);
    expect(await call().extras.after(1)).toBeNull();
  }
});
