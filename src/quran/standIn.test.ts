/*
  An ayah with no file in the chosen voice: first out of that voice's own
  recording of the surah, and only then said by another (owner, 17 Dec).
*/
const mockRemote = { whole: null as null | { url: string; starts: number[]; seek: boolean; words: number[][] }, files: {} as Record<string, string | null> };
const mockPlay = jest.fn();
jest.mock("@/lib/wordAudio", () => ({ canPlayWordAudio: () => true }));
jest.mock("@/lib/recitation", () => ({ ...jest.requireActual("@/lib/recitation"), playRecitation: (...a: unknown[]) => mockPlay(...a) }));
jest.mock("./offlineAudio", () => ({ localAudio: () => null, localSurah: () => null }));
jest.mock("./remote", () => ({
  quranApiConfigured: () => true,
  loadChapter: async () => null,
  surahAudio: async () => mockRemote.whole,
  ayahAudioUrl: async (key: string, r: number) => mockRemote.files[`${r}/${key}`] ?? null,
}));

import { ayahCut, listen, listenToAyah } from "./listen";
import { DEFAULT_RECITER, RECITERS, standInFor } from "./reciters";

const SUDAIS = 3;
const BADR = 10254;
const recording = { url: "whole", seek: true, starts: [0, 3000, 5500, 8500], words: [[], [], [], []] };
beforeEach(() => {
  mockPlay.mockClear();
  mockRemote.whole = null;
  mockRemote.files = { [`${DEFAULT_RECITER}/112:2`]: "afasy2" };
});

it("plays one ayah out of the voice's own recording when it can, with another reader behind it", async () => {
  mockRemote.whole = recording;
  listenToAyah(112, 2, SUDAIS);
  const [, , , , source, extras] = mockPlay.mock.calls[0];
  expect((await extras.whole()).url).toBe("whole");
  expect(await source(2)).toBe("afasy2");
  expect(await ayahCut(112, 2, SUDAIS)).toMatchObject({ url: "whole", fromMs: 3000, toMs: 5420 });
  /* A recording that cannot be jumped into gives no part but its first. */
  mockRemote.whole = { ...recording, seek: false };
  expect(await ayahCut(112, 2, SUDAIS)).toBeNull();
});

it("fills a gap in a surah with the stand-in, and leaves the rest in the chosen voice", async () => {
  mockRemote.files[`${SUDAIS}/112:1`] = "sudais1";
  listen("surah", 112, 1, 4, { translationId: 20, reciterId: SUDAIS });
  const source = mockPlay.mock.calls[0][4];
  expect([await source(1), await source(2)]).toEqual(["sudais1", "afasy2"]);
}, 10000);

it("a voice of whole surahs is only replaced when its recording cannot be had, never when it stalls", async () => {
  listen("surah", 112, 1, 4, { translationId: 20, reciterId: BADR });
  const source = mockPlay.mock.calls[0][4];
  expect(await source(2)).toBe("afasy2");
  mockRemote.whole = recording;
  expect(await source(2)).toBeNull();
});

it("nobody stands in for himself, and ids are never shared", () => {
  for (const r of RECITERS) expect(standInFor(r.id)).not.toBe(r.id);
  expect(new Set(RECITERS.map((r) => r.id)).size).toBe(RECITERS.length);
});
