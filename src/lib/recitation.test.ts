/*
  One recitation for the whole app: the surah's one recording followed by its
  times, cut to what was asked for, and the word being said. The player is a
  stand-in; time is moved by hand.
*/
type More = { fromMs?: number; loop?: boolean; onTime?: (ms: number) => void; stopAt?: { ms: number; onStop: () => void } };
const mockP = { url: "", more: {} as More, end: () => {}, stopped: 0, seeks: [] as number[], plays: [] as string[], lost: undefined as (() => void) | undefined };
jest.mock("./wordAudio", () => ({
  playThen: (url: string, end: () => void, owner: { onLost?: () => void }, more: More) => {
    mockP.plays.push(more?.fromMs ? `${url}@${more.fromMs}` : url);
    Object.assign(mockP, { url, end, more: more ?? {}, lost: owner?.onLost });
    return true;
  },
  prepareSound: jest.fn(),
  pauseAudio: jest.fn(),
  resumeAudio: () => true,
  audioSounding: () => true,
  /* As the real one does: whoever had the player is told it is gone. */
  stopAudio: () => {
    mockP.stopped += 1;
    const lost = mockP.lost;
    mockP.lost = undefined;
    lost?.();
  },
  seekAudio: (ms: number) => void mockP.seeks.push(ms),
  setAudioRate: jest.fn(),
  stopAudioAt: (stop: More["stopAt"]) => void (mockP.more = { ...mockP.more, stopAt: stop }),
  endAudioLoop: () => void (mockP.more = { ...mockP.more, loop: false }),
}));

import { renderHook, act } from "@testing-library/react-native";

import { usePrefs } from "@/state/prefs";

import { fileTimes, getRecitation, pauseRecitation, playRecitation, recitationCommand, resumeRecitation, stopRecitation, timesFor, useRecitedWord, wordAt } from "./recitation";

const whole = { url: "whole", seek: true, starts: [0, 3000, 5500, 8500], words: [[1, 0, 400, 2, 400, 2900], [1, 2950, 4000, 2, 4000, 5400], [1, 5500, 8400], [1, 8500, 13000]] };
const ready = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
const at = (ms: number) =>
  act(async () => {
    const { onTime, stopAt } = mockP.more;
    onTime?.(ms);
    if (stopAt && ms >= stopAt.ms) stopAt.onStop();
  });
const source = async (a: number) => `file${a}`;

beforeEach(() => {
  stopRecitation();
  Object.assign(mockP, { url: "", more: {}, stopped: 0, seeks: [], plays: [] });
  usePrefs.setState({ spoken: undefined });
});

it("finds the word being said, and again when he goes back to a phrase", () => {
  const w = [1, 0, 500, 2, 500, 900, 3, 900, 1500, 2, 1500, 2000, 3, 2000, 2600];
  expect([0, 600, 1000, 1600, 2100, 9999].map((ms) => wordAt(w, ms))).toEqual([1, 2, 3, 2, 3, 3]);
  expect(wordAt([], 10)).toBeUndefined();
  expect(fileTimes([[0, 1, 30, 800], [1, 2, 810, 2360]])).toEqual([1, 30, 800, 2, 810, 2360]);
  expect(timesFor([1, 0, 5, 2, 5, 9], 2)).toHaveLength(6);
  expect(timesFor([1, 0, 5, 2, 5, 9], 3)).toEqual([]);
});

it("the whole surah: ayah and word follow the recording, to its real end", async () => {
  const { result } = await renderHook(() => [useRecitedWord(112, 1), useRecitedWord(112, 2)]);
  playRecitation("surah", 112, 1, 4, source, { whole: async () => whole });
  await ready();
  expect(mockP.url).toBe("whole");
  await at(500);
  expect(result.current).toEqual([2, undefined]);
  await at(4100);
  expect(getRecitation()?.ayah).toBe(2);
  expect(result.current).toEqual([undefined, 2]);
  await at(12900);
  expect(getRecitation()?.ayah).toBe(4);
  expect(mockP.stopped).toBe(0);
  await act(async () => mockP.end());
  expect(getRecitation()).toBeNull();
});

it("one ayah out of the recording stops where it ends, and never moves to the next", async () => {
  playRecitation("ayah", 112, 2, 2, source, { whole: async () => whole });
  await ready();
  expect(mockP.more.fromMs).toBe(3000);
  await at(5300);
  expect(getRecitation()?.ayah).toBe(2);
  await at(5450);
  expect(getRecitation()).toBeNull();
  expect(mockP.stopped).toBe(1);
});

it("one ayah on repeat goes back inside the recording, also when it is very short", async () => {
  playRecitation("loop", 112, 2, 2, source, { whole: async () => ({ ...whole, starts: [0, 3000, 3600, 8500] }) });
  await ready();
  await at(3550);
  expect(mockP.seeks).toEqual([3000]);
  /* The old place, still reported for a moment, does not ask again. */
  await at(3590);
  expect(mockP.seeks).toEqual([3000]);
  await at(3010);
  await at(3550);
  expect(mockP.seeks).toEqual([3000, 3000]);
  expect(getRecitation()).toMatchObject({ ayah: 2, playing: true });
});

it("a recording that cannot be started part way leaves a later ayah to its own file, with its own word times", async () => {
  const { result } = await renderHook(() => useRecitedWord(112, 2));
  playRecitation("loop", 112, 2, 2, source, { whole: async () => ({ ...whole, seek: false }), words: () => [1, 0, 300, 2, 300, 900] });
  await ready();
  expect(mockP.url).toBe("file2");
  expect(mockP.more.loop).toBe(true);
  await at(400);
  expect(result.current).toBe(2);
});

it("without word times there is no word, so the whole ayah is lit", async () => {
  const { result } = await renderHook(() => useRecitedWord(112, 1));
  playRecitation("surah", 112, 1, 4, source, { words: () => [] });
  await ready();
  expect(mockP.url).toBe("file1");
  expect(result.current).toBeUndefined();
});

it("a basmala cut from a recording stops where it ends, then the surah begins; a voice with no ayah files waits for its recording", async () => {
  let give: (w: typeof whole) => void = () => {};
  playRecitation("surah", 112, 1, 4, async () => null, { only: true, intro: async () => ({ url: "fatiha", fromMs: 0, toMs: 5000 }), words: () => [1, 0, 900, 2, 900, 5000], whole: () => new Promise((r) => (give = r)) });
  await ready();
  expect(mockP.url).toBe("fatiha");
  const intro = mockP.more;
  expect(getRecitation()?.ayah).toBe(0);
  await at(5000);
  /* Told twice, as a player may: it still goes on once. */
  await act(async () => {
    intro.onTime?.(5100);
    intro.stopAt?.onStop();
  });
  expect(mockP.stopped).toBe(0);
  expect(getRecitation()).not.toBeNull();
  give(whole);
  await ready();
  expect(mockP.url).toBe("whole");
  expect(getRecitation()?.ayah).toBe(1);
});

/* The translation turned on and off while listening goes on from where it is (owner, 29 Dec). */
describe("the spoken translation, changed on the way", () => {
  const chosen = () => usePrefs.getState().spoken;
  const extras = { whole: async () => whole, aloud: async () => !!chosen(), after: async (a: number) => (chosen() ? `${chosen()}${a}` : null) };
  const choose = (id: string | undefined) => act(async () => void (usePrefs.getState().setSpoken(id), await new Promise((r) => setTimeout(r, 0))));
  const end = () => act(async () => void (mockP.end(), await new Promise((r) => setTimeout(r, 0))));

  it("on: the ayah is finished, then said, then the next; off again: nothing had changed", async () => {
    playRecitation("surah", 112, 1, 4, source, extras);
    await ready();
    await at(4100);
    await choose("en");
    await choose(undefined);
    expect(mockP.more.stopAt).toBeUndefined();
    await choose("en");
    expect(mockP.plays).toEqual(["whole"]);
    expect(mockP.more.stopAt?.ms).toBe(5400);
    await at(5400);
    await ready();
    expect(mockP.plays).toEqual(["whole", "en2"]);
    expect(getRecitation()).toMatchObject({ ayah: 2, speaking: true });
    await end();
    expect(mockP.plays.at(-1)).toBe("file3");
    expect(getRecitation()).toMatchObject({ ayah: 3, playing: true });
  });

  it("off during the Arabic: that ayah plays out, then back into the one recording", async () => {
    usePrefs.setState({ spoken: "en" });
    playRecitation("surah", 112, 1, 4, source, extras);
    await ready();
    expect(mockP.plays).toEqual(["file1"]);
    await choose(undefined);
    expect(mockP.plays).toEqual(["file1"]);
    await end();
    expect(mockP.plays).toEqual(["file1", "whole@3000"]);
    expect(getRecitation()?.ayah).toBe(2);
    await at(12900);
    expect(getRecitation()?.ayah).toBe(4);
    await end();
    expect(getRecitation()).toBeNull();
  });

  it("off while it is being said: on to the next ayah at once, and paused it stays paused", async () => {
    usePrefs.setState({ spoken: "en" });
    playRecitation("surah", 112, 1, 4, source, extras);
    await ready();
    await end();
    expect(mockP.plays.at(-1)).toBe("en1");
    await choose("ur");
    expect(mockP.plays.at(-1)).toBe("ur1");
    await act(async () => pauseRecitation());
    await choose(undefined);
    expect(mockP.plays.at(-1)).toBe("ur1");
    expect(getRecitation()).toMatchObject({ ayah: 2, playing: false });
    await act(async () => resumeRecitation());
    expect(mockP.plays.at(-1)).toBe("whole@3000");
  });

  it("one ayah on repeat by the player itself: said after this round, then round again", async () => {
    playRecitation("loop", 112, 2, 2, source, { ...extras, whole: undefined });
    await ready();
    expect(mockP.more.loop).toBe(true);
    await choose("en");
    expect(mockP.plays).toEqual(["file2"]);
    expect(mockP.more.loop).toBe(false);
    await end();
    await end();
    expect(mockP.plays).toEqual(["file2", "en2", "file2"]);
    await choose(undefined);
    await end();
    expect(mockP.plays.at(-1)).toBe("file2");
    expect(mockP.more.loop).toBe(true);
  });

  it("a run on repeat, and one ayah alone, say it and end where they should", async () => {
    playRecitation("loop", 112, 2, 3, source, extras);
    await ready();
    await at(6000);
    await choose("en");
    await at(8400);
    await ready();
    expect(mockP.plays.at(-1)).toBe("en3");
    await end();
    expect(mockP.plays.at(-1)).toBe("file2");
    await choose(undefined);
    await end();
    expect(mockP.plays.at(-1)).toBe("whole@5500");
    await at(8450);
    expect(mockP.seeks).toEqual([3000]);

    playRecitation("ayah", 112, 2, 2, source, extras);
    await ready();
    await choose("en");
    await at(5400);
    await ready();
    expect(mockP.plays.at(-1)).toBe("en2");
    await end();
    expect(getRecitation()).toBeNull();
  });

  it("turned on during the basmala, the first ayah follows by itself", async () => {
    playRecitation("surah", 112, 1, 4, source, { ...extras, intro: async () => "basmala" });
    await ready();
    await choose("en");
    expect(mockP.plays).toEqual(["basmala"]);
    await end();
    expect(mockP.plays).toEqual(["basmala", "file1"]);
  });
});

describe("the lock screen and AirPods buttons", () => {
  const press = (c: Parameters<typeof recitationCommand>[0]) => act(async () => recitationCommand(c));

  it("move inside the one recording, and a late report of the old place changes nothing", async () => {
    playRecitation("surah", 112, 1, 4, source, { whole: async () => whole });
    await ready();
    await at(3200);
    await press("next");
    expect(mockP.seeks).toEqual([5500]);
    expect(getRecitation()?.ayah).toBe(3);
    await at(3300);
    expect(getRecitation()?.ayah).toBe(3);
    await at(5600);
    await press("previous");
    expect(mockP.seeks).toEqual([5500, 3000]);
    await at(5700);
    expect(getRecitation()?.ayah).toBe(2);
    await at(3100);
    await at(5600);
    expect(getRecitation()?.ayah).toBe(3);
    expect(mockP.plays).toEqual(["whole"]);
  });

  it("go from file to file, two quick presses landing on the last one asked for", async () => {
    playRecitation("surah", 112, 1, 4, source);
    await ready();
    await act(async () => {
      recitationCommand("next");
      recitationCommand("next");
    });
    await ready();
    expect(getRecitation()?.ayah).toBe(3);
    expect(mockP.plays).toEqual(["file1", "file3"]);
  });

  it("stop at the ends, and go round on repeat", async () => {
    playRecitation("surah", 112, 3, 4, source, { whole: async () => whole });
    await ready();
    await at(8600);
    await press("next");
    expect(getRecitation()?.ayah).toBe(4);
    playRecitation("loop", 112, 2, 3, source, { whole: async () => whole });
    await ready();
    await press("previous");
    expect(getRecitation()?.ayah).toBe(3);
    await press("next");
    expect(getRecitation()?.ayah).toBe(2);
  });

  it("next during the basmala starts the first ayah, and only once", async () => {
    playRecitation("surah", 112, 1, 4, source, { intro: async () => "basmala" });
    await ready();
    const end = mockP.end;
    await press("next");
    await ready();
    await act(async () => end());
    await ready();
    expect(mockP.plays).toEqual(["basmala", "file1"]);
  });

  it("toggle pauses and carries on; next while paused plays", async () => {
    playRecitation("surah", 112, 1, 4, source, { whole: async () => whole });
    await ready();
    await press("toggle");
    expect(getRecitation()?.playing).toBe(false);
    await press("toggle");
    expect(getRecitation()?.playing).toBe(true);
    await press("pause");
    await press("next");
    expect(getRecitation()).toMatchObject({ ayah: 2, playing: true });
  });
});
