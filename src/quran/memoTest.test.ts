import type { Mark } from "@/recite/marks";

import { ayahList, cleanAyahs, countStrikes, failed, givesPartialCredit, offTrack, partWords, slipsLine, strikeLimit, testParts, wordText } from "./memoTest";
import { SURAHS } from "./tanzil";

const at = (ayah: number, word: number) => ({ surah: 67, ayah, word });
const mark = (id: string, kind: Mark["kind"], w: Mark["at"], o: Partial<Mark> = {}): Mark => ({ id, kind, at: w, confirmed: true, final: true, ...o });

describe("strikeLimit: a little looser for longer parts", () => {
  it.each([
    [15, 1],
    [50, 1],
    [51, 2],
    [150, 2],
    [300, 3],
    [301, 4],
  ])("%i words -> %i", (w, n) => expect(strikeLimit(w)).toBe(n));
});

describe("testParts", () => {
  const none = new Set<number>();
  it("tests a short surah in one sitting", () => {
    expect(testParts(112, 1, 4, none)).toEqual([{ surah: 112, from: 1, to: 4 }]);
    expect(testParts(67, 1, 30, none)).toEqual([{ surah: 67, from: 1, to: 30 }]);
  });

  it("cuts a long surah into even parts of at most ten ayahs", () => {
    const parts = testParts(2, 1, 286, none);
    expect(parts[0].from).toBe(1);
    expect(parts[parts.length - 1].to).toBe(286);
    for (const p of parts) expect(p.to - p.from + 1).toBeLessThanOrEqual(10);
    for (let i = 1; i < parts.length; i++) expect(parts[i].from).toBe(parts[i - 1].to + 1);
  });

  it("skips ayahs already passed, so only the rest is tested", () => {
    const start = SURAHS[112 - 1].start;
    expect(testParts(112, 1, 4, new Set([start, start + 1]))).toEqual([{ surah: 112, from: 3, to: 4 }]);
    expect(testParts(112, 1, 4, new Set([start, start + 1, start + 2, start + 3]))).toEqual([]);
    expect(testParts(112, 1, 4, new Set([start + 1]))).toEqual([
      { surah: 112, from: 1, to: 1 },
      { surah: 112, from: 3, to: 4 },
    ]);
  });

  it("counts words as the reciter screens show them", () => {
    expect(partWords({ surah: 112, from: 1, to: 4 })).toBeGreaterThan(10);
    expect(partWords({ surah: 112, from: 1, to: 4 })).toBeLessThan(25);
  });
});

describe("countStrikes", () => {
  it("counts settled slips, never tajweed notes", () => {
    const m = [mark("a", "wrong", at(1, 2)), mark("b", "tajweed", at(1, 3))];
    expect(countStrikes(m, [], false)).toEqual({ strikes: 1, skipped: false });
  });

  it("does not count a word still owed until the recitation is over", () => {
    const owed = [mark("a", "missed", at(2, 1), { final: false })];
    expect(countStrikes(owed, [], false).strikes).toBe(0);
    expect(countStrikes(owed, [], true).strikes).toBe(1);
  });

  it("counts a shown word once, even if the checker also marks it", () => {
    const m = [mark("a", "missed", at(3, 4))];
    expect(countStrikes(m, ["67:3:4"], false).strikes).toBe(1);
    expect(countStrikes([], ["67:3:4", "67:3:5"], false).strikes).toBe(2);
  });

  it("ends the test one past the limit, or on a skipped passage", () => {
    expect(failed({ strikes: 1, skipped: false }, 1)).toBe(false);
    expect(failed({ strikes: 2, skipped: false }, 1)).toBe(true);
    expect(failed(countStrikes([mark("s", "skipped", at(5, 1))], [], false), 4)).toBe(true);
  });
});

describe("offTrack", () => {
  const part = { surah: 1, from: 1, to: 7 };
  const base = { begun: true, tracker: "locked", place: null, level: 0.3 };
  it("is off when locked on another surah, as when switching to Al-Ikhlas", () => {
    expect(offTrack(part, { ...base, place: { surah: 112, ayah: 1, word: 1 } })).toBe(true);
    expect(offTrack(part, { ...base, place: { surah: 1, ayah: 6, word: 1 } })).toBe(false);
  });
  it("is off when lost while still speaking, not when quiet", () => {
    expect(offTrack(part, { ...base, tracker: "lost" })).toBe(true);
    expect(offTrack(part, { ...base, tracker: "lost", level: 0 })).toBe(false);
  });
  it("never counts before the part has been heard (a basmala first)", () => {
    expect(offTrack(part, { ...base, begun: false, place: { surah: 27, ayah: 30, word: 1 } })).toBe(false);
  });
});

describe("repeated words and the basmala", () => {
  it("never tests Al-Faatiha's basmala", () => {
    expect(testParts(1, 1, 7, new Set())).toEqual([{ surah: 1, from: 2, to: 7 }]);
    expect(testParts(1, 1, 1, new Set())).toEqual([]);
  });
  it("is on track when the words heard are the words due next, wherever they lock", () => {
    const part = { surah: 1, from: 2, to: 7 };
    /* Saying 1:3 "ar-Rahman" can lock on the basmala's "ar-Rahman" (1:1 word 3). */
    expect(wordText({ surah: 1, ayah: 1, word: 3 })).toBe(wordText({ surah: 1, ayah: 3, word: 1 }));
    const s = { begun: true, tracker: "locked", level: 0.3, place: { surah: 1, ayah: 1, word: 3 } };
    expect(offTrack(part, { ...s, next: [{ surah: 1, ayah: 3, word: 1 }] })).toBe(false);
    expect(offTrack(part, { ...s, next: [{ surah: 1, ayah: 5, word: 1 }] })).toBe(true);
  });
  it("says what is left, not a score that reads like the end", () => {
    expect(slipsLine(0, 1)).toBe("1 slip allowed");
    expect(slipsLine(1, 2)).toBe("1 slip, 1 more allowed");
    expect(slipsLine(1, 1)).toBe("No more slips allowed: the next one ends the test");
  });
});

describe("cleanAyahs: partial credit when a test ends early", () => {
  const ayahs = [1, 2, 3, 4, 5].map((n) => ({ n, words: 10 }));
  const heard = { "67:1": 10, "67:2": 10, "67:3": 10, "67:4": 6 };

  it("counts ayahs said through with no slip, word shown or skip", () => {
    expect(cleanAyahs(67, ayahs, heard, [], [])).toEqual([1, 2, 3]);
    expect(cleanAyahs(67, ayahs, heard, [mark("a", "wrong", at(2, 4))], [])).toEqual([1, 3]);
    expect(cleanAyahs(67, ayahs, heard, [], ["67:3:2"])).toEqual([1, 2]);
    expect(cleanAyahs(67, ayahs, heard, [mark("t", "tajweed", at(1, 1))], [])).toEqual([1, 2, 3]);
    expect(cleanAyahs(67, ayahs, heard, [mark("u", "wrong", at(1, 1), { confirmed: false, final: false })], [])).toEqual([1, 2, 3]);
  });

  it("counts nothing at or after a skipped passage", () => {
    expect(cleanAyahs(67, ayahs, { ...heard, "67:4": 999 }, [mark("s", "skipped", at(2, 1))], [])).toEqual([1]);
  });

  it("is for surahs of 15 ayahs or more, or longer than about a page (owner, 17 Dec)", () => {
    const without = Array.from({ length: 114 }, (_, i) => i + 1).filter((n) => !givesPartialCredit(n));
    expect(without).toEqual([1, 93, 94, 95, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114]);
  });

  it("names the ayahs plainly", () => {
    expect(ayahList([3])).toBe("ayah 3");
    expect(ayahList([1, 2, 3, 4, 5, 6])).toBe("ayahs 1 to 6");
    expect(ayahList([1, 2, 3, 5])).toBe("ayahs 1 to 3 and 5");
  });
});

/* Owner, 18 Dec: a pass flashed the opening card before the celebration. */
describe("testView", () => {
  const { testView } = jest.requireActual("./memoTest") as typeof import("./memoTest");
  it("stays on the test while it ends, until the result is in", () => {
    expect(testView({ result: null, phase: "listening", closing: false })).toBe("live");
    expect(testView({ result: null, phase: "stopping", closing: true })).toBe("live");
    expect(testView({ result: null, phase: "idle", closing: true })).toBe("live");
    expect(testView({ result: "passed", phase: "idle", closing: true })).toBe("passed");
  });
  it("shows the opening card only before a start", () => {
    expect(testView({ result: null, phase: "idle", closing: false })).toBe("intro");
    expect(testView({ result: null, phase: "error", closing: false })).toBe("intro");
    expect(testView({ result: "stopped", phase: "idle", closing: false })).toBe("stopped");
  });
});
