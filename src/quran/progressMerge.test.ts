import { cleanProgress, isEmptyProgress, mergeProgress, type Progress } from "./progressMerge";
import { foldStatus } from "./status";

const T = Date.UTC(2026, 11, 1);
const empty: Progress = { events: [], passed: [], bookmarks: [] };
const phone: Progress = {
  events: [
    { type: "surah_status_set", at: T, surah: 112, memorized: true },
    { type: "ayah_status_set", at: T + 5, index: 10, understood: true },
  ],
  passed: [6221, 6222],
  bookmarks: [300, 10],
};

describe("mergeProgress", () => {
  it("an empty copy never wipes the other, either way round", () => {
    expect(mergeProgress(empty, phone)).toEqual(phone);
    expect(mergeProgress(phone, empty)).toEqual(phone);
  });

  it("joins two phones, and the later mark wins for an ayah", () => {
    const other: Progress = {
      events: [
        { type: "ayah_status_set", at: T + 10, index: 6221, memorized: false },
        { type: "ayah_status_set", at: T + 1, index: 10, understood: false },
      ],
      passed: [5],
      bookmarks: [7, 10],
    };
    const m = mergeProgress(phone, other);
    const maps = foldStatus(m.events);
    expect(maps.memorized[6221]).toBe(0);
    expect(maps.memorized[6222]).toBe(1);
    expect(maps.understood[10]).toBe(1);
    expect(m.passed).toEqual([5, 6221, 6222]);
    expect(m.bookmarks).toEqual([300, 10, 7]);
    /* Merging again changes nothing. */
    expect(mergeProgress(m, other)).toEqual(m);
    expect(mergeProgress(m, phone)).toEqual(m);
  });
});

describe("cleanProgress", () => {
  it("keeps good rows and drops anything malformed", () => {
    const p = cleanProgress({
      events: [
        { type: "ayah_status_set", at: T, index: 3, memorized: true },
        { type: "ayah_status_set", at: T, index: 99999, memorized: true },
        { type: "surah_status_set", at: T, surah: 115, memorized: true },
        { type: "ayah_status_set", at: 5, index: 3, memorized: true },
        { type: "ayah_status_set", at: T, index: 3 },
        { type: "drop_table", at: T },
      ],
      passed: [1, -1, "x", 7000],
      bookmarks: "nope",
    });
    expect(p).toEqual({ events: [{ type: "ayah_status_set", at: T, index: 3, memorized: true }], passed: [1], bookmarks: [] });
    expect(isEmptyProgress(cleanProgress(null))).toBe(true);
  });
});
