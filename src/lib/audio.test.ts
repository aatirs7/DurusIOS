import { endOf, getRecitation, pauseRecitation, playRecitation, resumeRecitation, stopRecitation, turnAt, wordAt } from "./recitation";
import { pauseAudio, playAudio, playClip, resumeAudio, setMicOpen, stopAudio } from "./wordAudio";
import { usePrefs } from "@/state/prefs";

/*
  The one shared player (wordAudio) and the recitation on top of it. The
  native audio module is faked: what is checked is the order of things, the
  audio session set for playback before every new sound, and that two sounds
  never play at once.
*/

const calls: string[] = [];
let finish: (() => void) | null = null;
/* The second player, which loads the sound due next: told apart from the first only in `calls`. */
const fakeSpare = {
  setPlaybackRate: jest.fn((r: number, _q?: string) => calls.push(`rate ${r}`)),
  replace: jest.fn((u: string) => calls.push(`prepare ${u}`)),
  seekTo: jest.fn(async () => undefined),
  play: jest.fn(() => calls.push("play")),
  pause: jest.fn(() => calls.push("pause")),
  addListener: jest.fn((_e: string, f: (s: { didJustFinish?: boolean }) => void) => {
    finish = () => f({ didJustFinish: true });
    return { remove: () => undefined };
  }),
};
let made = 0;
const fakePlayer = {
  setPlaybackRate: jest.fn((r: number, _q?: string) => calls.push(`rate ${r}`)),
  replace: jest.fn((u: string) => calls.push(`replace ${u}`)),
  seekTo: jest.fn(async () => undefined),
  play: jest.fn(() => calls.push("play")),
  pause: jest.fn(() => calls.push("pause")),
  addListener: jest.fn((_e: string, f: (s: { didJustFinish?: boolean }) => void) => {
    finish = () => f({ didJustFinish: true });
    return { remove: () => undefined };
  }),
};
const mockAudio = {
  setAudioModeAsync: jest.fn(async (m: Record<string, unknown>) => {
    calls.push(`mode ${m.interruptionMode} rec=${m.allowsRecording}`);
  }),
  createAudioPlayer: jest.fn((u: string) => {
    calls.push(`create ${u}`);
    return made++ === 0 ? fakePlayer : fakeSpare;
  }),
};
jest.mock("expo", () => ({ requireOptionalNativeModule: () => ({}) }));
jest.mock("expo-audio", () => mockAudio);

const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

/* Nothing left playing, so the end watch's timer never outlives a test. */
afterEach(() => {
  stopRecitation();
  stopAudio();
});

beforeEach(() => {
  stopRecitation();
  calls.length = 0;
  finish = null;
});

describe("the shared player", () => {
  it("sets the playback mode, clearing the microphone's, before the first sound, and waits for it", async () => {
    expect(playAudio("a.mp3")).toBe(true);
    await settle();
    expect(calls).toEqual(["mode doNotMix rec=false", "mode mixWithOthers rec=false", "create a.mp3", "play"]);
    expect(mockAudio.createAudioPlayer).toHaveBeenCalledWith("a.mp3", { keepAudioSessionActive: true });
  });

  it("then replaces sound with sound straight away, never two at once", async () => {
    playAudio("a.mp3");
    await settle();
    calls.length = 0;
    expect(playAudio("b.mp3")).toBe(true);
    /* Synchronous: no gap for the session to be let go in. */
    expect(calls).toEqual(["replace b.mp3", "play"]);
  });

  it("plays nothing while a microphone is open, stops what was playing, and sets the mode again after", async () => {
    playAudio("a.mp3");
    await settle();
    calls.length = 0;
    setMicOpen(true);
    expect(calls).toEqual(["pause"]);
    expect(playAudio("b.mp3")).toBe(false);
    setMicOpen(false);
    calls.length = 0;
    expect(playAudio("b.mp3")).toBe(true);
    await settle();
    expect(calls.filter((c) => c !== "pause")).toEqual(["mode doNotMix rec=false", "mode mixWithOthers rec=false", "replace b.mp3", "play"]);
    stopAudio();
  });

  it("a pause while a sound is still loading holds it until resume", async () => {
    setMicOpen(false); /* so the next sound waits for the mode before it loads */
    calls.length = 0;
    playAudio("c.mp3");
    pauseAudio();
    await settle();
    expect(calls).not.toContain("play");
    resumeAudio();
    await settle();
    expect(calls.at(-1)).toBe("play");
    stopAudio();
  });
});

describe("the speed of a recitation", () => {
  const source = async (a: number) => `ayah${a}.mp3`;
  const rates = () => [...fakePlayer.setPlaybackRate.mock.calls, ...fakeSpare.setPlaybackRate.mock.calls];
  beforeEach(() => {
    fakePlayer.setPlaybackRate.mockClear();
    fakeSpare.setPlaybackRate.mockClear();
  });
  afterEach(() => {
    stopRecitation();
    usePrefs.setState({ listenSpeed: undefined });
    /* The players are shared by every test: left at 1. */
    playAudio("reset.mp3");
    stopAudio();
  });

  it("at 1, never chosen, the player is not told a speed at all", async () => {
    playRecitation("surah", 1, 6, 7, source);
    await settle();
    finish?.();
    await settle();
    expect(rates()).toEqual([]);
  });

  it("every sound of a recitation is given the speed before it plays, on whichever player plays it", async () => {
    usePrefs.setState({ listenSpeed: 1.5 });
    calls.length = 0;
    playRecitation("surah", 1, 6, 7, source);
    await settle();
    expect(calls.indexOf("rate 1.5")).toBeGreaterThanOrEqual(0);
    expect(calls.indexOf("rate 1.5")).toBeLessThan(calls.indexOf("play"));
    calls.length = 0;
    finish?.();
    await settle();
    /* Ayah 7, on the other player: the speed again, then play. */
    expect(calls.filter((c) => c === "rate 1.5" || c === "play")).toEqual(["rate 1.5", "play"]);
    expect(fakePlayer.setPlaybackRate.mock.calls.length).toBeGreaterThan(0);
    expect(fakeSpare.setPlaybackRate.mock.calls.length).toBeGreaterThan(0);
    expect(rates().every(([r, q]) => r === 1.5 && q === "high")).toBe(true);
  });

  it("a word, or anything else, played after a slowed recitation is back at 1", async () => {
    usePrefs.setState({ listenSpeed: 0.75 });
    playRecitation("ayah", 1, 2, 2, source);
    await settle();
    stopRecitation();
    calls.length = 0;
    playAudio("word.mp3");
    await settle();
    expect(calls.filter((c) => c.startsWith("rate") || c === "play")).toEqual(["rate 1", "play"]);
  });

  it("a new speed while it plays is given to the player at once, and nothing restarts", async () => {
    playRecitation("surah", 1, 1, 7, source);
    await settle();
    calls.length = 0;
    usePrefs.setState({ listenSpeed: 0.75 });
    expect(calls).toEqual(["rate 0.75"]);
    expect(getRecitation()).toMatchObject({ ayah: 1, playing: true });
    /* Nothing playing: only kept for next time. */
    stopRecitation();
    calls.length = 0;
    usePrefs.setState({ listenSpeed: 1.25 });
    expect(calls).toEqual([]);
  });

  it("one ayah on repeat is repeated by the player at 1, and started again from here at any other speed", async () => {
    const fp = fakePlayer as typeof fakePlayer & { loop?: boolean };
    const fs = fakeSpare as typeof fakeSpare & { loop?: boolean };
    playRecitation("loop", 1, 2, 2, source);
    await settle();
    expect(fp.loop === true || fs.loop === true).toBe(true);
    stopRecitation();
    fp.loop = undefined;
    fs.loop = undefined;
    usePrefs.setState({ listenSpeed: 1.5 });
    playRecitation("loop", 1, 2, 2, source);
    await settle();
    expect(fp.loop === true || fs.loop === true).toBe(false);
    calls.length = 0;
    finish?.();
    await settle();
    expect(calls.filter((c) => c === "rate 1.5" || c === "play")).toEqual(["rate 1.5", "play"]);
    expect(getRecitation()).toMatchObject({ mode: "loop", ayah: 2, playing: true });
  });

  it("one ayah already on repeat at 1 is started again when another speed is chosen, and stays paused if it was", async () => {
    const fp = fakePlayer as typeof fakePlayer & { loop?: boolean };
    const fs = fakeSpare as typeof fakeSpare & { loop?: boolean };
    playRecitation("loop", 1, 2, 2, source);
    await settle();
    expect(fp.loop === true || fs.loop === true).toBe(true);
    calls.length = 0;
    usePrefs.setState({ listenSpeed: 0.75 });
    await settle();
    expect(fp.loop === true || fs.loop === true).toBe(false);
    expect(calls.filter((c) => c === "rate 0.75" || c === "play")).toEqual(["rate 0.75", "play"]);
    expect(getRecitation()).toMatchObject({ mode: "loop", ayah: 2, from: 2, last: 2, playing: true });
    /* From here it is a new speed on the same sound. */
    calls.length = 0;
    usePrefs.setState({ listenSpeed: 1.25 });
    expect(calls).toEqual(["rate 1.25"]);
    stopRecitation();
    usePrefs.setState({ listenSpeed: undefined });
    playAudio("reset.mp3");
    playRecitation("loop", 1, 2, 2, source);
    await settle();
    pauseRecitation();
    calls.length = 0;
    usePrefs.setState({ listenSpeed: 1.5 });
    await settle();
    expect(calls).not.toContain("play");
    expect(getRecitation()).toMatchObject({ mode: "loop", playing: false });
    resumeRecitation();
    await settle();
    expect(calls.filter((c) => c === "rate 1.5" || c === "play")).toEqual(["rate 1.5", "play"]);
  });

  it("puts the speed back when the player has gone back to 1 by itself", async () => {
    jest.useFakeTimers();
    const fp = fakePlayer as typeof fakePlayer & { playing?: boolean; playbackRate?: number };
    const fs = fakeSpare as typeof fakeSpare & { playing?: boolean; playbackRate?: number };
    usePrefs.setState({ listenSpeed: 1.5 });
    playRecitation("ayah", 1, 2, 2, source);
    await settle();
    Object.assign(fp, { playing: true, playbackRate: 1.5 });
    Object.assign(fs, { playing: true, playbackRate: 1.5 });
    calls.length = 0;
    jest.advanceTimersByTime(600);
    expect(calls).toEqual([]);
    Object.assign(fp, { playbackRate: 1 });
    Object.assign(fs, { playbackRate: 1 });
    jest.advanceTimersByTime(300);
    expect(calls).toContain("rate 1.5");
    Object.assign(fp, { playing: undefined, playbackRate: undefined });
    Object.assign(fs, { playing: undefined, playbackRate: undefined });
    stopRecitation();
    jest.useRealTimers();
  });

  it("a word cut from a recording still stops at its end on the clock", async () => {
    jest.useFakeTimers();
    playClip("verse.mp3", 1000, 1900);
    await settle();
    calls.length = 0;
    jest.advanceTimersByTime(950);
    expect(calls).toEqual([]);
    jest.advanceTimersByTime(20);
    expect(calls).toEqual(["pause"]);
    stopAudio();
    jest.useRealTimers();
  });

  it("the word lit is found in the recording's own time, with a touch more lead when faster", () => {
    /* word, from, to */
    const words = [1, 0, 500, 2, 500, 1000, 3, 1000, 1600];
    expect(wordAt(words, 430)).toBe(1);
    expect(wordAt(words, 440)).toBe(2);
    /* Slowed: the same place in the recording is the same word. */
    expect(wordAt(words, 430, 0.5)).toBe(1);
    expect(wordAt(words, 440, 0.5)).toBe(2);
    /* Faster: each look covers more of the recording, so it is lit 90 ms of it early, the same 60 ms on the clock. */
    expect(wordAt(words, 400, 1.5)).toBe(1);
    expect(wordAt(words, 410, 1.5)).toBe(2);
    expect(wordAt(words, 2000, 1.5)).toBe(3);
  });

  it("turns back before the next ayah by more of the recording when faster", () => {
    expect(turnAt(8500, 1)).toBe(8420);
    expect(turnAt(8500, 0.5)).toBe(8420);
    expect(turnAt(8500, 1.5)).toBe(8380);
    expect(turnAt(Infinity, 1.5)).toBe(Infinity);
  });

  it("an ayah out of a recording is over well before the next one, but not before its own last word", () => {
    expect(endOf(8500)).toBe(8300);
    expect(endOf(8500, [1, 5000, 6000, 2, 6000, 7000])).toBe(8300);
    expect(endOf(8500, [1, 5000, 6000, 2, 6000, 8390])).toBe(8390);
    /* Marked right up to the next: still a little before it. */
    expect(endOf(8500, [1, 5000, 8500])).toBe(8420);
    expect(endOf(Infinity, [1, 0, 900])).toBe(Infinity);
  });

  it("stops at that place itself, quiet by then, and the next sound is loud again", async () => {
    jest.useFakeTimers();
    const both = (v: Record<string, unknown>) => {
      Object.assign(fakePlayer, v);
      Object.assign(fakeSpare, v);
    };
    const volumes = () => [fakePlayer, fakeSpare].map((p) => (p as { volume?: number }).volume ?? 1);
    both({ playing: true, currentTime: 3, isLoaded: true, volume: 1 });
    playRecitation("ayah", 112, 2, 2, source, { only: true, whole: async () => ({ url: "surah.mp3", starts: [0, 3000, 5500, 8500], seek: true }) });
    await settle();
    /* A look long before the stop: it plays on. */
    both({ currentTime: 5.0 });
    jest.advanceTimersByTime(100);
    expect(getRecitation()).toMatchObject({ ayah: 2 });
    expect(volumes()).toEqual([1, 1]);
    /* 60 ms before it: fading. */
    both({ currentTime: 5.24 });
    jest.advanceTimersByTime(120);
    expect(Math.min(...volumes())).toBeCloseTo(0.5, 1);
    expect(getRecitation()).not.toBeNull();
    /* Paused there, it stays. */
    pauseRecitation();
    jest.advanceTimersByTime(500);
    expect(getRecitation()).toMatchObject({ playing: false });
    resumeRecitation();
    both({ currentTime: 5.295 });
    jest.advanceTimersByTime(20);
    expect(getRecitation()).toBeNull();
    playAudio("word.mp3");
    await settle();
    const heardOn = [fakePlayer, fakeSpare].filter((p) => ((p as { volume?: number }).volume ?? 1) === 1);
    expect(heardOn.length).toBe(2);
    both({ playing: undefined, currentTime: undefined, isLoaded: undefined, volume: undefined });
    stopAudio();
    jest.useRealTimers();
  });

  it("a run inside the one recording turns back sooner at 1.5, so the next ayah is not heard", async () => {
    jest.useFakeTimers();
    const both = (v: Record<string, unknown>) => {
      Object.assign(fakePlayer, v);
      Object.assign(fakeSpare, v);
    };
    both({ playing: true, currentTime: 0, isLoaded: true });
    usePrefs.setState({ listenSpeed: 1.5 });
    playRecitation("loop", 112, 2, 3, source, { whole: async () => ({ url: "surah.mp3", starts: [0, 3000, 5500, 8500], seek: true }) });
    await settle();
    fakePlayer.seekTo.mockClear();
    fakeSpare.seekTo.mockClear();
    /* 110 ms of the recording before ayah 4: at 1 this is not yet the turn, at 1.5 the next look would be too late. */
    both({ currentTime: 8.39 });
    jest.advanceTimersByTime(100);
    expect([...fakePlayer.seekTo.mock.calls, ...fakeSpare.seekTo.mock.calls]).toEqual([[3, 0, 0]]);
    both({ playing: undefined, currentTime: undefined, isLoaded: undefined });
    stopRecitation();
    jest.useRealTimers();
  });
});

describe("a translation spoken after each ayah", () => {
  const source = async (a: number) => `ayah${a}.mp3`;
  const after = async (a: number) => `said${a}.mp3`;
  const both = (v: Record<string, unknown>) => {
    Object.assign(fakePlayer, v);
    Object.assign(fakeSpare, v);
  };
  /* What each start played, in order: the last sound loaded on either player before it. */
  const heard = () => calls.filter((c) => /mp3$/.test(c)).map((c) => c.split(" ")[1]);
  const end = async () => {
    finish?.();
    await settle();
    await settle();
  };
  afterEach(() => {
    both({ playing: undefined, currentTime: undefined, isLoaded: undefined, isBuffering: undefined, loop: undefined });
    stopRecitation();
    usePrefs.setState({ listenSpeed: undefined });
    jest.useRealTimers();
  });

  it("goes ayah, its translation, the next ayah, and ends after the last translation", async () => {
    const onDone = jest.fn();
    playRecitation("surah", 1, 6, 7, source, { after, onDone });
    await settle();
    await settle();
    expect(getRecitation()).toMatchObject({ ayah: 6 });
    expect(getRecitation()?.speaking).toBeFalsy();
    await end();
    expect(getRecitation()).toMatchObject({ ayah: 6, speaking: true, playing: true });
    await end();
    expect(getRecitation()).toMatchObject({ ayah: 7 });
    expect(getRecitation()?.speaking).toBeFalsy();
    await end();
    expect(getRecitation()).toMatchObject({ ayah: 7, speaking: true });
    expect(onDone).not.toHaveBeenCalled();
    await end();
    expect(getRecitation()).toBeNull();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect([...new Set(heard())]).toEqual(["ayah6.mp3", "said6.mp3", "ayah7.mp3", "said7.mp3"]);
  });

  it("keeps its own speed, even when another is chosen while it is spoken", async () => {
    usePrefs.setState({ listenSpeed: 1.5 });
    playRecitation("surah", 1, 6, 7, source, { after });
    await settle();
    await settle();
    calls.length = 0;
    await end();
    const rates = () => calls.filter((c) => c.startsWith("rate")).map((c) => Number(c.split(" ")[1]));
    /* Nothing faster is asked of the player that says it (one still at 1 is not told again). */
    expect(rates().filter((r) => r !== 1)).toEqual([]);
    calls.length = 0;
    usePrefs.setState({ listenSpeed: 1.25 });
    expect(rates()).toEqual([]);
    await end();
    expect(rates().at(-1)).toBe(1.25);
    calls.length = 0;
    /* Ayah 7's, on a player that has recited faster: put back to 1. */
    await end();
    expect(getRecitation()).toMatchObject({ ayah: 7, speaking: true });
    expect(rates().at(-1) ?? 1).toBe(1);
  });

  it("is said each time when one ayah is repeated", async () => {
    playRecitation("loop", 1, 2, 2, source, { after });
    await settle();
    await settle();
    expect([fakePlayer, fakeSpare].some((p) => (p as { loop?: boolean }).loop === true)).toBe(false);
    for (let i = 0; i < 2; i++) {
      await end();
      expect(getRecitation()).toMatchObject({ ayah: 2, speaking: true });
      await end();
      expect(getRecitation()).toMatchObject({ ayah: 2 });
      expect(getRecitation()?.speaking).toBeFalsy();
    }
  });

  it("is left out when there is none, and the recitation goes on when it does not come", async () => {
    playRecitation("surah", 1, 5, 7, source, { after: async () => null });
    await settle();
    await settle();
    await end();
    expect(getRecitation()).toMatchObject({ ayah: 6 });
    stopRecitation();

    jest.useFakeTimers();
    playRecitation("surah", 1, 1, 7, source, { after });
    await settle();
    await settle();
    for (const a of [1, 2]) {
      await end();
      expect(getRecitation()).toMatchObject({ ayah: a, speaking: true });
      both({ playing: false, isLoaded: false });
      jest.advanceTimersByTime(7300);
      await settle();
      await settle();
      expect(getRecitation()).toMatchObject({ ayah: a + 1, playing: true });
      both({ isLoaded: undefined, playing: undefined });
    }
    /* Twice lost: not asked for again in this run. */
    await end();
    expect(getRecitation()).toMatchObject({ ayah: 4 });
    expect(getRecitation()?.speaking).toBeFalsy();
  });

  it("pauses and goes on while it is spoken", async () => {
    playRecitation("surah", 1, 6, 7, source, { after });
    await settle();
    await settle();
    await end();
    pauseRecitation();
    expect(getRecitation()).toMatchObject({ speaking: true, playing: false });
    resumeRecitation();
    expect(getRecitation()).toMatchObject({ speaking: true, playing: true });
  });

  it("follows a part of a longer recording, which ends where the next ayah begins", async () => {
    jest.useFakeTimers();
    both({ playing: true, currentTime: 3, isLoaded: true });
    playRecitation("surah", 112, 2, 3, async (a) => ({ url: "surah.mp3", fromMs: a * 1500, toMs: a * 1500 + 1400 }), { after });
    await settle();
    await settle();
    both({ currentTime: 4.45 });
    jest.advanceTimersByTime(140);
    await settle();
    await settle();
    expect(getRecitation()).toMatchObject({ ayah: 2, speaking: true });
    finish?.();
    await settle();
    await settle();
    expect(getRecitation()).toMatchObject({ ayah: 3 });
    expect(getRecitation()?.speaking).toBeFalsy();
  });

  it("turned on while the surah's one recording plays: it stops at that ayah's end, not a moment into the next", async () => {
    jest.useFakeTimers();
    both({ playing: true, currentTime: 3.1, isLoaded: true });
    const whole = async () => ({ url: "surah.mp3", seek: true, starts: [0, 3000, 5500, 8500] });
    playRecitation("surah", 112, 1, 4, async (a) => `ayah${a}.mp3`, { whole, after, aloud: async () => usePrefs.getState().spoken === "en" });
    await settle();
    jest.advanceTimersByTime(100);
    expect(getRecitation()).toMatchObject({ ayah: 2 });
    calls.length = 0;
    usePrefs.setState({ spoken: "en" });
    await settle();
    /* Nothing is started or stopped by the choice itself. */
    expect(calls.filter((c) => c === "play" || c === "pause")).toEqual([]);
    both({ currentTime: 5.28 });
    jest.advanceTimersByTime(140);
    await settle();
    expect(getRecitation()?.speaking).toBeFalsy();
    both({ currentTime: 5.3 });
    jest.advanceTimersByTime(20);
    await settle();
    await settle();
    expect(getRecitation()).toMatchObject({ ayah: 2, speaking: true });
    usePrefs.setState({ spoken: undefined });
    await settle();
  });
});

describe("recitation", () => {
  const source = async (a: number) => `ayah${a}.mp3`;

  it("plays a surah ayah after ayah, then stops at the last", async () => {
    playRecitation("surah", 1, 6, 7, source);
    await settle();
    expect(getRecitation()).toMatchObject({ mode: "surah", surah: 1, ayah: 6, playing: true });
    finish?.();
    await settle();
    expect(getRecitation()).toMatchObject({ ayah: 7, playing: true });
    /* Ayah 7 was loaded while 6 played, so it starts at once. */
    expect(calls.join(" ")).toMatch(/(create|prepare|replace) ayah7\.mp3.*play/);
    finish?.();
    await settle();
    expect(getRecitation()).toBeNull();
  });

  it("plays the basmala first when given one, then ayah 1", async () => {
    calls.length = 0;
    playRecitation("surah", 112, 1, 4, source, { intro: async () => "basmala.mp3" });
    await settle();
    expect(calls.filter((c) => c === "play")).toHaveLength(1);
    /* The basmala is its own place, so ayah 1 is not lit yet (owner, 17 Dec). */
    expect(getRecitation()).toMatchObject({ surah: 112, ayah: 0, playing: true });
    finish?.();
    await settle();
    expect(calls.filter((c) => c === "play")).toHaveLength(2);
    expect(getRecitation()).toMatchObject({ surah: 112, ayah: 1, playing: true });
    stopRecitation();
  });

  it("moves on when a sound reaches its end but no finish event comes", async () => {
    jest.useFakeTimers();
    const fp = fakePlayer as typeof fakePlayer & { duration?: number; currentTime?: number; playing?: boolean };
    playRecitation("surah", 2, 1, 7, source, { intro: async () => "basmala.mp3" });
    await settle();
    expect(getRecitation()).toMatchObject({ ayah: 0 });
    Object.assign(fakeSpare, { duration: 4, currentTime: 4, playing: false });
    Object.assign(fp, { duration: 4, currentTime: 4, playing: false });
    jest.advanceTimersByTime(1500);
    await settle();
    expect(getRecitation()).toMatchObject({ ayah: 1 });
    Object.assign(fakeSpare, { duration: undefined, currentTime: undefined, playing: undefined });
    Object.assign(fp, { duration: undefined, currentTime: undefined, playing: undefined });
    stopRecitation();
    jest.useRealTimers();
  });

  it("asks again when a loaded sound never started, but not while paused", async () => {
    jest.useFakeTimers();
    const fp = fakePlayer as typeof fakePlayer & { duration?: number; currentTime?: number; playing?: boolean };
    playRecitation("surah", 2, 1, 7, source);
    await settle();
    Object.assign(fp, { duration: 4, currentTime: 0, playing: false });
    Object.assign(fakeSpare, { duration: 4, currentTime: 0, playing: false });
    calls.length = 0;
    jest.advanceTimersByTime(1500);
    expect(calls).toEqual(["play"]);
    pauseRecitation();
    calls.length = 0;
    jest.advanceTimersByTime(5000);
    expect(calls).toEqual([]);
    Object.assign(fakeSpare, { duration: undefined, currentTime: undefined, playing: undefined });
    Object.assign(fp, { duration: undefined, currentTime: undefined, playing: undefined });
    stopRecitation();
    jest.useRealTimers();
  });

  describe("the surah as one recording", () => {
    const whole = async () => ({ url: "surah.mp3", starts: [0, 3000, 5500, 8500], seek: true });
    const both = (v: Record<string, unknown>) => {
      Object.assign(fakePlayer, v);
      Object.assign(fakeSpare, v);
    };
    beforeEach(() => {
      jest.useFakeTimers();
      both({ playing: true, currentTime: 0, isLoaded: true });
    });
    afterEach(() => {
      both({ playing: undefined, currentTime: undefined, isLoaded: undefined, isBuffering: undefined, loop: undefined });
      stopRecitation();
      jest.useRealTimers();
    });

    it("plays one file and moves the lit ayah with the time, with no new sound between ayahs", async () => {
      playRecitation("surah", 112, 1, 4, source, { whole });
      await settle();
      expect(calls.some((c) => c.includes("surah.mp3"))).toBe(true);
      expect(getRecitation()).toMatchObject({ ayah: 1 });
      calls.length = 0;
      both({ currentTime: 3.05 });
      jest.advanceTimersByTime(100);
      expect(getRecitation()).toMatchObject({ ayah: 2 });
      both({ currentTime: 8.6 });
      jest.advanceTimersByTime(100);
      expect(getRecitation()).toMatchObject({ ayah: 4 });
      expect(calls).toEqual([]);
      finish?.();
      expect(getRecitation()).toBeNull();
    });

    it("starts part way at that ayah, and ayah by ayah when the file cannot be jumped into", async () => {
      fakePlayer.seekTo.mockClear();
      fakeSpare.seekTo.mockClear();
      playRecitation("surah", 112, 3, 4, source, { whole });
      await settle();
      expect([...fakePlayer.seekTo.mock.calls, ...fakeSpare.seekTo.mock.calls]).toEqual([[5.5, 0, 0]]);
      calls.length = 0;
      playRecitation("surah", 112, 3, 4, source, { whole: async () => ({ ...(await whole()), seek: false }) });
      await settle();
      expect(calls.some((c) => c.includes("ayah3.mp3"))).toBe(true);
      expect(calls.some((c) => c.includes("surah.mp3"))).toBe(false);
    });

    it("goes on ayah by ayah when the recording stops coming, but not while paused", async () => {
      playRecitation("surah", 112, 1, 4, source, { whole });
      await settle();
      both({ currentTime: 3.05 });
      jest.advanceTimersByTime(100);
      both({ playing: false, isBuffering: true });
      pauseRecitation();
      jest.advanceTimersByTime(20000);
      await settle();
      expect(getRecitation()).toMatchObject({ ayah: 2, playing: false });
      resumeRecitation();
      calls.length = 0;
      jest.advanceTimersByTime(7200);
      await settle();
      expect(calls.some((c) => c.includes("ayah2.mp3"))).toBe(true);
      expect(getRecitation()).toMatchObject({ ayah: 2, playing: true });
    });

    it("repeats a run of ayahs inside the one recording, with no new sound at the turn", async () => {
      playRecitation("loop", 112, 2, 3, source, { whole });
      await settle();
      both({ currentTime: 5.6 });
      jest.advanceTimersByTime(100);
      expect(getRecitation()).toMatchObject({ ayah: 3, from: 2, last: 3 });
      calls.length = 0;
      fakePlayer.seekTo.mockClear();
      fakeSpare.seekTo.mockClear();
      const seeks = () => [...fakePlayer.seekTo.mock.calls, ...fakeSpare.seekTo.mock.calls];
      /* Ayah 4 is about to begin: back to ayah 2, once, though the old place is still reported. */
      both({ currentTime: 8.45 });
      jest.advanceTimersByTime(300);
      expect(seeks()).toEqual([[3, 0, 0]]);
      expect(getRecitation()).toMatchObject({ ayah: 2 });
      both({ currentTime: 3.1 });
      jest.advanceTimersByTime(100);
      expect(getRecitation()).toMatchObject({ ayah: 2, playing: true });
      expect(calls).toEqual([]);
    });

    it("repeats one ayah, and the loop does not stay on for the next sound", async () => {
      playRecitation("loop", 112, 2, 2, source);
      await settle();
      const looped = [fakePlayer, fakeSpare].filter((p) => (p as { loop?: boolean }).loop === true);
      expect(looped).toHaveLength(1);
      expect(getRecitation()).toMatchObject({ mode: "loop", ayah: 2 });
      playAudio("word.mp3");
      /* A word mixes with other apps' sound and a recitation does not, so the session is set first. */
      await settle();
      expect([fakePlayer, fakeSpare].some((p) => (p as { loop?: boolean }).loop === true)).toBe(false);
    });
  });

  it("pauses and resumes in place", async () => {
    playRecitation("ayah", 2, 255, 255, source);
    await settle();
    calls.length = 0;
    pauseRecitation();
    expect(getRecitation()).toMatchObject({ playing: false });
    expect(calls).toEqual(["pause"]);
    resumeRecitation();
    await settle();
    expect(getRecitation()).toMatchObject({ playing: true });
    expect(calls.at(-1)).toBe("play");
  });

  it("a pause while the next ayah's link is on its way holds it", async () => {
    playRecitation("surah", 1, 1, 7, source);
    pauseRecitation();
    await settle();
    expect(calls).not.toContain("play");
    expect(getRecitation()).toMatchObject({ playing: false });
    resumeRecitation();
    await settle();
    expect(calls.filter((c) => c === "play")).toHaveLength(1);
    expect(getRecitation()).toMatchObject({ playing: true });
  });

  it("ends when something else takes the player", async () => {
    playRecitation("surah", 1, 1, 7, source);
    await settle();
    playAudio("word.mp3");
    expect(getRecitation()).toBeNull();
  });

  it("ends when the microphone opens", async () => {
    playRecitation("surah", 1, 1, 7, source);
    await settle();
    setMicOpen(true);
    expect(getRecitation()).toBeNull();
    setMicOpen(false);
  });

  it("a new run replaces the last, and the last never moves on", async () => {
    playRecitation("surah", 1, 1, 7, source);
    await settle();
    const oldFinish = finish;
    playRecitation("ayah", 2, 1, 1, source);
    await settle();
    oldFinish?.();
    await settle();
    expect(getRecitation()).toMatchObject({ mode: "ayah", surah: 2, ayah: 1 });
  });
});
