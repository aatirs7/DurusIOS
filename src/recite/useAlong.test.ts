import { act, renderHook } from "@testing-library/react-native";

import { revealedAyahs } from "@/quran/memoTest";
import { foldStatus } from "@/quran/status";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { useQuranStatus } from "@/state/quranStatus";

import { saidTo, takeBack, type Mark } from "./marks";
import { nextToShow, useAlong } from "./useAlong";

/* Reciting along: only what is said fills in, and what was said with the page hidden counts as memorized (owner, 17 Dec). */

let mockSend: (e: unknown) => void = () => {};
let mockSettle: () => void = () => {};
jest.mock("./engine", () => ({
  listen: async (_: unknown, onEvent: (e: unknown) => void) => {
    mockSend = onEvent;
    return { stop: async () => mockSettle() };
  },
}));
jest.mock("./mic", () => ({ micPermission: async () => "granted" }));
jest.mock("./native", () => ({ canRecite: () => true }));
jest.mock("./model", () => ({ useModelState: () => ({ kind: "ready" }) }));

const words = (surah: number, ayah: number) => ayahForDisplay(SURAHS[surah - 1].start + ayah - 1).split(" ").length;
const at = (surah: number, ayah: number, word: number) => ({ surah, ayah, word });
const BAQARAH = { surah: 2, fromAyah: 1, toAyah: 286 };
const slip = (surah: number, ayah: number, over: Partial<Mark> = {}): Mark => ({ id: `${surah}:${ayah}`, kind: "wrong", at: at(surah, ayah, 1), confirmed: true, final: true, ...over });

describe("saidTo", () => {
  it("starting at the sixth ayah leaves the first five alone", () => {
    expect(saidTo({}, at(2, 6, 1), BAQARAH, words)).toEqual({ "2:6": 1 });
    expect(saidTo({ "2:6": 9 }, at(2, 7, 2), BAQARAH, words)).toEqual({ "2:6": 999, "2:7": 2 });
  });
  it("an ayah jumped over stays hidden, but a very short one can pass between two looks", () => {
    expect(saidTo({ "2:6": 3 }, at(2, 9, 1), BAQARAH, words)).toEqual({ "2:6": 3, "2:9": 1 });
    const rahman = { surah: 55, fromAyah: 1, toAyah: 78 };
    /* 55:64 is one word. */
    expect(saidTo({ "55:63": 4 }, at(55, 65, 1), rahman, words)).toEqual({ "55:63": 999, "55:64": 999, "55:65": 1 });
  });
  it("ignores a place outside the passage, and takes back what the engine takes back", () => {
    expect(saidTo({}, at(55, 13, 1), { surah: 55, fromAyah: 21, toAyah: 30 }, words)).toEqual({});
    expect(takeBack({ "2:1": 1, "2:6": 2 }, [at(2, 1, 1)])).toEqual({ "2:6": 2 });
  });
});

describe("revealedAyahs", () => {
  const none = new Set<number>();
  it("counts ayahs said to the end with no slip, from wherever they started", () => {
    const heard = { "2:6": 999, "2:7": 999, "2:8": 2 };
    expect(revealedAyahs(2, heard, [], null, none)).toEqual([6, 7]);
    expect(revealedAyahs(2, heard, [slip(2, 7)], null, none)).toEqual([6]);
    /* What was not said before the start is not a slip; a tajweed note is not one either. */
    expect(revealedAyahs(2, heard, [slip(2, 1, { kind: "skipped" }), slip(2, 6, { kind: "tajweed" })], null, none)).toEqual([6, 7]);
  });
  it("never counts an ayah that was showing", () => {
    expect(revealedAyahs(2, { "2:6": 999, "2:7": 999 }, [], new Set([6]), none)).toEqual([6]);
    expect(revealedAyahs(2, { "2:6": 999 }, [], none, none)).toEqual([]);
  });
  it("a short surah counts only as a whole", () => {
    const heard = { "112:1": 999, "112:2": 999, "112:3": 999 };
    expect(revealedAyahs(112, heard, [], null, none)).toEqual([]);
    expect(revealedAyahs(112, { ...heard, "112:4": 999 }, [], null, none)).toEqual([1, 2, 3, 4]);
    expect(revealedAyahs(112, heard, [], null, new Set([4]))).toEqual([1, 2, 3]);
  });
});

describe("useAlong", () => {
  const say = (surah: number, ayah: number, word: number) => mockSend({ type: "position", state: "locked", expected: at(surah, ayah, word), observed: [{ word: at(surah, ayah, word) }] });
  const memorized = (surah: number, ayah: number) => foldStatus(useQuranStatus.getState().events).memorized[SURAHS[surah - 1].start + ayah - 1];
  beforeEach(() => {
    mockSettle = () => {};
    useQuranStatus.setState({ events: [], passed: [] });
  });
  const begin = async (hide: boolean) => {
    const h = await renderHook(() => useAlong());
    await act(async () => h.result.current.start(BAQARAH, hide));
    return h;
  };

  it("marks what was said with the page hidden, once it stops", async () => {
    const { result } = await begin(true);
    await act(async () => [6, 7].forEach((a) => say(2, a, words(2, a))));
    expect(memorized(2, 6)).toBe(0);
    await act(async () => result.current.stop());
    expect([1, 5, 6, 7, 8].map((a) => memorized(2, a))).toEqual([0, 0, 1, 1, 0]);
    expect(result.current.line).toBe("Ayahs 6 to 7 memorized");
    expect(result.current.on).toBe(false);
  });
  it("stuck: Next ayah shows one ayah, and that one never counts", async () => {
    const { result } = await begin(true);
    await act(async () => say(2, 6, words(2, 6)));
    await act(async () => result.current.peek());
    expect(result.current.seen["2:7"]).toBe(999);
    expect(result.current.seen["2:8"]).toBeUndefined();
    expect(result.current.looking).toEqual({ surah: 2, ayah: 7 });
    expect(result.current.hide).toBe(true);
    await act(async () => [7, 8].forEach((a) => say(2, a, words(2, a))));
    await act(async () => result.current.stop());
    expect([6, 7, 8].map((a) => memorized(2, a))).toEqual([1, 0, 1]);
  });
  it("a slip the engine settles only as it stops still counts against the ayah", async () => {
    const { result } = await begin(true);
    await act(async () => [6, 7].forEach((a) => say(2, a, words(2, a))));
    mockSettle = () => mockSend({ type: "checker", id: "x", state: "confirmed", errorClass: "wrong_word", location: at(2, 7, 1) });
    await act(async () => result.current.stop());
    expect([6, 7].map((a) => memorized(2, a))).toEqual([1, 0]);
    expect(result.current.line).toBe("Ayah 6 memorized, 1 to check");
  });
  it("reciting with the words showing marks nothing, and showing them part way stops the count there", async () => {
    const a = await begin(false);
    await act(async () => say(2, 6, words(2, 6)));
    await act(async () => a.result.current.stop());
    expect(memorized(2, 6)).toBe(0);
    const b = await begin(true);
    await act(async () => say(2, 6, words(2, 6)));
    await act(async () => b.result.current.toggleHide());
    await act(async () => say(2, 7, words(2, 7)));
    await act(async () => b.result.current.stop());
    expect([6, 7].map((x) => memorized(2, x))).toEqual([1, 0]);
  });
  it("leaving the page keeps what was said, once the engine has settled", async () => {
    const { result, unmount } = await begin(true);
    await act(async () => [6, 7].forEach((a) => say(2, a, words(2, a))));
    mockSettle = () => mockSend({ type: "checker", id: "x", state: "confirmed", errorClass: "wrong_word", location: at(2, 7, 1) });
    /* As a screen does: its own cleanup calls leave as everything unmounts. */
    const { leave } = result.current;
    await act(async () => {
      unmount();
      leave();
    });
    await act(async () => {});
    expect([6, 7].map((a) => memorized(2, a))).toEqual([1, 0]);
  });
  it("what the engine marks before the first ayah said is not shown as something to check", async () => {
    const { result } = await begin(true);
    await act(async () => {
      say(2, 6, words(2, 6));
      mockSend({ type: "checker", id: "s", state: "confirmed", errorClass: "skipped_passage", location: at(2, 1, 1) });
    });
    expect(result.current.r.shownMarks).toEqual([]);
    await act(async () => result.current.stop());
    expect(result.current.result).toMatchObject({ toCheck: 0, credited: [6], unseen: true });
  });
  /* A friend's ask, 18 Dec: skipping ahead with the words hidden is not followed. */
  const IKHLAS = { surah: 112, fromAyah: 1, toAyah: 4 };
  const ikhlas = async (hide: boolean) => {
    const h = await renderHook(() => useAlong());
    await act(async () => h.result.current.start(IKHLAS, hide));
    return h;
  };
  it("hidden, a jump from the first ayah to the fourth is not followed, and nothing is marked for it", async () => {
    const { result } = await ikhlas(true);
    await act(async () => say(112, 1, words(112, 1)));
    await act(async () => {
      say(112, 4, 2);
      mockSend({ type: "checker", id: "j", state: "confirmed", errorClass: "skipped_passage", location: at(112, 2, 1) });
      mockSend({ type: "checker", id: "k", state: "suspected", due: true, errorClass: "omitted_word", location: at(112, 3, 1) });
      say(112, 4, words(112, 4));
    });
    expect(result.current.seen).toEqual({ "112:1": words(112, 1) });
    expect(result.current.r.word).toEqual(at(112, 1, words(112, 1)));
    expect(result.current.r.shownMarks).toEqual([]);
    expect(result.current.on).toBe(true);
    /* Next ayah shows the one owed, not one after the jump. */
    expect(nextToShow(IKHLAS, result.current.r.heard, {})).toBe(2);
    /* Back where they were: it goes on, and the jump's marks stay away even if raised again. */
    await act(async () => {
      say(112, 2, words(112, 2));
      mockSend({ type: "checker", id: "j", state: "confirmed", errorClass: "skipped_passage", location: at(112, 2, 1) });
      [3, 4].forEach((a) => say(112, a, words(112, a)));
    });
    await act(async () => result.current.stop());
    expect(result.current.result).toMatchObject({ toCheck: 0, whole: true, credited: [1, 2, 3, 4] });
  });
  it("hidden, a real slip after coming back still counts", async () => {
    const { result } = await ikhlas(true);
    await act(async () => {
      say(112, 1, words(112, 1));
      say(112, 4, 1);
      say(112, 2, words(112, 2));
      mockSend({ type: "checker", id: "w", state: "confirmed", errorClass: "wrong_word", location: at(112, 2, 1) });
    });
    expect(result.current.r.shownMarks.map((m) => m.id)).toEqual(["w"]);
  });
  it("with the words showing a jump is followed as before", async () => {
    const { result } = await ikhlas(false);
    await act(async () => {
      say(112, 1, words(112, 1));
      say(112, 4, 2);
    });
    expect(result.current.seen["112:4"]).toBe(2);
    expect(result.current.r.word).toEqual(at(112, 4, 2));
  });
  it("hidden, the next ayah, an earlier one and a very short one passed over are not jumps", async () => {
    const h = await renderHook(() => useAlong());
    await act(async () => h.result.current.start({ surah: 55, fromAyah: 1, toAyah: 78 }, true));
    await act(async () => {
      say(55, 63, 4);
      say(55, 65, 1);
      say(55, 62, 1);
    });
    expect(h.result.current.seen).toMatchObject({ "55:62": 1, "55:63": 999, "55:64": 999, "55:65": 1 });
  });
  /* A friend's ask, 18 Dec: say the ayah again and the red goes. */
  it("saying an ayah again takes down the marks passed over, and keeps the others", async () => {
    const { result } = await begin(true);
    const wrong = (id: string, ayah: number, word: number) => mockSend({ type: "checker", id, state: "confirmed", errorClass: "wrong_word", location: at(2, ayah, word) });
    await act(async () => {
      say(2, 6, 3);
      wrong("a", 6, 2);
      say(2, 6, words(2, 6));
      say(2, 7, 4);
      wrong("b", 7, 2);
      wrong("c", 7, 4);
    });
    expect(result.current.r.shownMarks.map((m) => m.id)).toEqual(["a", "b", "c"]);
    /* Back to the start of ayah 7, said up to its third word: only the mark passed again goes. */
    await act(async () => {
      say(2, 7, 1);
      say(2, 7, 3);
    });
    expect(result.current.r.shownMarks.map((m) => m.id)).toEqual(["a", "c"]);
    /* The engine settling the old mark later does not bring it back; a word wrong again is marked afresh. */
    await act(async () => {
      wrong("b", 7, 2);
      wrong("d", 7, 3);
      say(2, 7, 5);
    });
    expect(result.current.r.shownMarks.map((m) => m.id)).toEqual(["a", "d"]);
  });
  it("the place wavering back and then far on again takes nothing down", async () => {
    const { result } = await begin(true);
    await act(async () => {
      say(2, 6, words(2, 6));
      mockSend({ type: "checker", id: "a", state: "confirmed", errorClass: "wrong_word", location: at(2, 6, 3) });
      say(2, 7, 9);
      mockSend({ type: "checker", id: "b", state: "confirmed", errorClass: "wrong_word", location: at(2, 7, 2) });
      say(2, 6, 1);
      say(2, 7, 10);
    });
    expect(result.current.r.shownMarks.map((m) => m.id)).toEqual(["a", "b"]);
  });
  it("one word back is not a second go", async () => {
    const { result } = await begin(true);
    await act(async () => {
      say(2, 6, 4);
      mockSend({ type: "checker", id: "a", state: "confirmed", errorClass: "wrong_word", location: at(2, 6, 3) });
      say(2, 6, 3);
      say(2, 6, 5);
    });
    expect(result.current.r.shownMarks.map((m) => m.id)).toEqual(["a"]);
  });
});

describe("nextToShow", () => {
  it("shows the ayah you are part way through, else the one after, and then further on", () => {
    expect(nextToShow(BAQARAH, {}, {})).toBe(1);
    expect(nextToShow(BAQARAH, { "2:6": 2 }, {})).toBe(6);
    expect(nextToShow(BAQARAH, { "2:6": 999 }, {})).toBe(7);
    expect(nextToShow(BAQARAH, { "2:6": 999 }, { "2:7": true })).toBe(8);
  });
  it("has nothing after the last ayah", () => {
    expect(nextToShow({ surah: 112, fromAyah: 1, toAyah: 4 }, { "112:4": 999 }, {})).toBeNull();
  });
});
