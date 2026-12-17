import { getRecitation, pauseRecitation, playRecitation, resumeRecitation, stopRecitation } from "./recitation";
import { pauseAudio, playAudio, resumeAudio, setMicOpen, stopAudio } from "./wordAudio";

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
  for (let i = 0; i < 6; i++) await Promise.resolve();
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
