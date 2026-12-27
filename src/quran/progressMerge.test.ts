import { cleanProgress, isEmptyProgress, mergeProgress, type Collection, type Progress } from "./progressMerge";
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
    expect(mergeProgress(empty, phone)).toEqual({ ...phone, bookmarkAt: {} });
    expect(mergeProgress(phone, empty)).toEqual({ ...phone, bookmarkAt: {} });
  });

  it("a bookmark removed on the phone stays removed, and one added later elsewhere comes back", () => {
    const server: Progress = { ...empty, bookmarks: [300, 10], bookmarkAt: { 300: T, 10: T } };
    const removed: Progress = { ...empty, bookmarks: [10], bookmarkAt: { 300: T + 50, 10: T } };
    const m = mergeProgress(removed, server);
    expect(m.bookmarks).toEqual([10]);
    expect(mergeProgress(m, server).bookmarks).toEqual([10]);
    /* An older copy with no times never brings it back either. */
    expect(mergeProgress(m, { ...empty, bookmarks: [300] }).bookmarks).toEqual([10]);
    const readded: Progress = { ...empty, bookmarks: [300], bookmarkAt: { 300: T + 90 } };
    expect(mergeProgress(m, readded).bookmarks.sort()).toEqual([10, 300]);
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
    expect(p).toEqual({ events: [{ type: "ayah_status_set", at: T, index: 3, memorized: true }], passed: [1], bookmarks: [], bookmarkAt: {} });
    expect(isEmptyProgress(cleanProgress(null))).toBe(true);
  });
});

describe("bookmark collections", () => {
  const friday: Collection = { id: "aaaaaa", name: "Friday", ayahs: [300, 10], made: T, at: T + 10 };
  const duas: Collection = { id: "bbbbbb", name: "Duas", ayahs: [10], made: T + 1, at: T + 1 };
  const base: Progress = { ...empty, bookmarks: [300, 10, 7], bookmarkAt: { 300: T, 10: T, 7: T } };
  const withBoth: Progress = { ...base, collections: [friday, duas] };

  it("a copy with no collections (an older server) never removes the phone's, either way round", () => {
    expect(mergeProgress(withBoth, base).collections).toEqual([friday, duas]);
    expect(mergeProgress(base, withBoth).collections).toEqual([friday, duas]);
    expect(mergeProgress(withBoth, empty).collections).toEqual([friday, duas]);
    /* And a copy without any has no collection fields at all, as before. */
    expect("collections" in mergeProgress(base, empty)).toBe(false);
    expect("collectionsGone" in mergeProgress(base, empty)).toBe(false);
  });

  it("joins two phones' collections, oldest made first", () => {
    const m = mergeProgress({ ...base, collections: [duas] }, { ...base, collections: [friday] });
    expect(m.collections).toEqual([friday, duas]);
  });

  it("the later change wins for a collection, whole, whichever side it is on", () => {
    const renamed: Collection = { ...friday, name: "Jumuah", ayahs: [7], at: T + 99 };
    const a = { ...base, collections: [friday, duas] };
    const b = { ...base, collections: [renamed] };
    expect(mergeProgress(a, b).collections).toEqual([renamed, duas]);
    expect(mergeProgress(b, a)).toEqual(mergeProgress(a, b));
    /* Merging again changes nothing. */
    const m = mergeProgress(a, b);
    expect(mergeProgress(m, a)).toEqual(m);
    expect(mergeProgress(m, b)).toEqual(m);
  });

  it("two changes in the same millisecond settle the same way on both sides", () => {
    const x = { ...base, collections: [{ ...friday, name: "X" }] };
    const y = { ...base, collections: [{ ...friday, name: "Y" }] };
    expect(mergeProgress(x, y)).toEqual(mergeProgress(y, x));
  });

  it("a deleted collection stays deleted, unless it was changed after the delete", () => {
    const deleted: Progress = { ...base, collections: [duas], collectionsGone: { aaaaaa: T + 50 } };
    const m = mergeProgress(deleted, withBoth);
    expect(m.collections).toEqual([duas]);
    expect(m.collectionsGone).toEqual({ aaaaaa: T + 50 });
    expect(mergeProgress(withBoth, deleted)).toEqual(m);
    expect(mergeProgress(m, withBoth)).toEqual(m);
    /* Its bookmarks are untouched. */
    expect(m.bookmarks).toEqual([300, 10, 7]);
    const later: Progress = { ...base, collections: [{ ...friday, at: T + 80 }] };
    expect(mergeProgress(deleted, later).collections?.map((c) => c.id)).toEqual(["aaaaaa", "bbbbbb"]);
  });

  it("a bookmark removed on one phone leaves the collections that came from the other", () => {
    const removed: Progress = { ...empty, bookmarks: [10, 7], bookmarkAt: { 300: T + 500, 10: T, 7: T } };
    const m = mergeProgress(removed, withBoth);
    expect(m.bookmarks).toEqual([10, 7]);
    expect(m.collections).toEqual([{ ...friday, ayahs: [10] }, duas]);
    expect(mergeProgress(m, withBoth)).toEqual(m);
  });

  it("cleans what arrives: bad ids, names, times and ayahs are dropped", () => {
    const p = cleanProgress({
      bookmarks: [10],
      collections: [
        { id: "aaaaaa", name: `  ${"n".repeat(60)}  `, ayahs: [10, 10, -1, 99999, "x"], made: T, at: T + 1 },
        { id: "aaaaaa", name: "Same id again", ayahs: [], made: T, at: T + 2 },
        { id: "NOT OK", name: "Bad id", ayahs: [], made: T, at: T },
        { id: "cccccc", name: "   ", ayahs: [], made: T, at: T },
        { id: "dddddd", name: "No time", ayahs: [] },
        { id: "eeeeee", name: "No made", ayahs: "nope", at: T + 3 },
        null,
        "junk",
      ],
      collectionsGone: { ffffff: T, "bad id": T, gggggg: "soon", hhhhhh: 5 },
    });
    expect(p.collections).toEqual([
      { id: "aaaaaa", name: "n".repeat(40), ayahs: [10], made: T, at: T + 1 },
      { id: "eeeeee", name: "No made", ayahs: [], made: T + 3, at: T + 3 },
    ]);
    expect(p.collectionsGone).toEqual({ ffffff: T });
    expect(cleanProgress({ collections: "nope", collectionsGone: [1] })).toEqual({ events: [], passed: [], bookmarks: [], bookmarkAt: {} });
  });

  it("a backup holding only collections is not empty", () => {
    expect(isEmptyProgress({ ...empty, collections: [{ ...duas, ayahs: [] }] })).toBe(false);
    expect(isEmptyProgress({ ...empty, collectionsGone: { aaaaaa: T } })).toBe(true);
  });
});
