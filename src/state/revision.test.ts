import { SURAHS } from "@/quran/tanzil";

import { dueAt, passageFrom, passageKey, revisePassages } from "./revision";

const TOTAL = 6236;
const DAY = 86_400_000;

function memorize(...ranges: [number, number, number][]): Uint8Array {
  const m = new Uint8Array(TOTAL);
  for (const [surah, from, to] of ranges) for (let a = from; a <= to; a++) m[SURAHS[surah - 1].start + a - 1] = 1;
  return m;
}

describe("revision", () => {
  it("never recited is due now; a good streak spaces out; needs work is tomorrow", () => {
    expect(dueAt(undefined)).toBe(0);
    expect(dueAt({ last: 1000, streak: 0 })).toBe(1000 + DAY);
    expect(dueAt({ last: 1000, streak: 1 })).toBe(1000 + DAY);
    expect(dueAt({ last: 1000, streak: 2 })).toBe(1000 + 3 * DAY);
    expect(dueAt({ last: 1000, streak: 5 })).toBe(1000 + 30 * DAY);
    expect(dueAt({ last: 1000, streak: 12 })).toBe(1000 + 30 * DAY);
  });

  it("cuts each memorized run into even passages of at most ten", () => {
    /* Al Mulk (30 ayahs) whole, and Al Ikhlas. */
    const p = revisePassages(memorize([67, 1, 30], [112, 1, 4]), {});
    expect(p.map((x) => x.key)).toEqual(["67:1-10", "67:11-20", "67:21-30", "112:1-4"]);
    /* A run of 12 becomes two of 6, not 10 and 2. */
    expect(revisePassages(memorize([2, 1, 12]), {}).map((x) => x.key)).toEqual(["2:1-6", "2:7-12"]);
  });

  it("puts the most due first and recently good ones last", () => {
    const now = Date.now();
    const log = { [passageKey(112, 1, 4)]: { last: now, streak: 3 } };
    const p = revisePassages(memorize([112, 1, 4], [113, 1, 5]), log);
    expect(p[0].key).toBe("113:1-5");
    expect(p[1].key).toBe("112:1-4");
    expect(p[1].due).toBe(now + 7 * DAY);
  });

  it("practises the memorized run from an ayah, or the next five", () => {
    const m = memorize([67, 1, 30]);
    expect(passageFrom(67, 3, m)).toEqual({ from: 3, to: 12 });
    expect(passageFrom(67, 28, m)).toEqual({ from: 28, to: 30 });
    expect(passageFrom(2, 255, m)).toEqual({ from: 255, to: 259 });
    expect(passageFrom(1, 5, m)).toEqual({ from: 5, to: 7 });
  });
});

describe("a recitation in other pieces", () => {
  it("counts for the passages it took in", () => {
    const memorized = new Uint8Array(6236);
    const x = SURAHS[92];
    for (let a = 1; a <= x.ayahs; a++) memorized[x.start + a - 1] = 1;
    const now = Date.now();
    const whole = revisePassages(memorized, { "93:1-11": { last: now, streak: 1 } });
    expect(whole.map((p) => p.last)).toEqual([now, now]);
    const split = revisePassages(memorized, { "93:1-4": { last: now - 5, streak: 1 }, "93:5-11": { last: now, streak: 1 } });
    expect(split.map((p) => p.last)).toEqual([now - 5, now]);
    const half = revisePassages(memorized, { "93:1-4": { last: now, streak: 1 } });
    expect(half.every((p) => p.last === null)).toBe(true);
  });
});
