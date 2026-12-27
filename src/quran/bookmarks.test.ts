import {
  addToCollection,
  bookmarksNewestFirst,
  collectionAyahs,
  collectionName,
  collectionsInOrder,
  collectionsOf,
  createCollection,
  deleteCollection,
  dropFromCollections,
  newCollectionId,
  removeFromCollection,
  renameCollection,
} from "./bookmarks";

describe("bookmarksNewestFirst", () => {
  it("keeps the stored order when no times are known (bookmarks from before times were kept)", () => {
    expect(bookmarksNewestFirst([300, 10, 7])).toEqual([300, 10, 7]);
    expect(bookmarksNewestFirst([300, 10, 7], {})).toEqual([300, 10, 7]);
    expect(bookmarksNewestFirst([300, 10, 7], null)).toEqual([300, 10, 7]);
  });
  it("puts the latest added first, whatever order a backup merge left the list in", () => {
    expect(bookmarksNewestFirst([10, 300, 7], { 10: 100, 300: 300, 7: 200 })).toEqual([300, 7, 10]);
  });
  it("puts those with a time before those without, which stay in stored order", () => {
    expect(bookmarksNewestFirst([5, 10, 6, 300], { 10: 100, 300: 300 })).toEqual([300, 10, 5, 6]);
  });
  it("ignores times of removed bookmarks and repeats, and leaves its input alone", () => {
    const stored = [10, 10, 7];
    expect(bookmarksNewestFirst(stored, { 10: 100, 7: 200, 999: 900 })).toEqual([7, 10]);
    expect(stored).toEqual([10, 10, 7]);
  });
  it("is empty for none", () => {
    expect(bookmarksNewestFirst([], { 1: 1 })).toEqual([]);
  });
});

describe("collections", () => {
  const T = Date.UTC(2026, 11, 18);
  const two = () => createCollection(createCollection([], "aaaaaa", "Friday", T), "bbbbbb", "Duas", T + 1, [7, 7, 9]);

  it("makes one with a tidy name, an id and both times, and adds it at the end", () => {
    const list = createCollection(undefined, "aaaaaa", "  Friday   night ", T);
    expect(list).toEqual([{ id: "aaaaaa", name: "Friday night", ayahs: [], made: T, at: T }]);
    expect(two().map((c) => c.name)).toEqual(["Friday", "Duas"]);
    expect(two()[1].ayahs).toEqual([7, 9]);
  });

  it("makes nothing without a name or with an id already used", () => {
    const list = two();
    expect(createCollection(list, "cccccc", "   ", T)).toBe(list);
    expect(createCollection(list, "aaaaaa", "Again", T)).toBe(list);
    expect(collectionName("x".repeat(90)).length).toBe(40);
  });

  it("gives ids the backup accepts, different each time", () => {
    const a = newCollectionId(T, 0.25);
    const b = newCollectionId(T, 0.75);
    expect(a).toMatch(/^[a-z0-9]{6,40}$/);
    expect(newCollectionId(T, 0)).toMatch(/^[a-z0-9]{6,40}$/);
    expect(a).not.toBe(b);
  });

  it("renames, moving the changed time and nothing else", () => {
    const list = two();
    const next = renameCollection(list, "aaaaaa", "Jumuah", T + 50);
    expect(next[0]).toEqual({ id: "aaaaaa", name: "Jumuah", ayahs: [], made: T, at: T + 50 });
    expect(next[1]).toBe(list[1]);
    expect(renameCollection(list, "aaaaaa", "Friday", T + 50)).toBe(list);
    expect(renameCollection(list, "aaaaaa", "  ", T + 50)).toBe(list);
    expect(renameCollection(list, "zzzzzz", "Other", T + 50)).toBe(list);
  });

  it("adds an ayah to several collections and takes it out of one", () => {
    let list = addToCollection(two(), "aaaaaa", 7, T + 10);
    expect(collectionsOf(list, 7)).toEqual(["aaaaaa", "bbbbbb"]);
    expect(list[0].at).toBe(T + 10);
    expect(addToCollection(list, "aaaaaa", 7, T + 20)).toBe(list);
    list = removeFromCollection(list, "bbbbbb", 7, T + 30);
    expect(collectionsOf(list, 7)).toEqual(["aaaaaa"]);
    expect(list[1]).toEqual({ id: "bbbbbb", name: "Duas", ayahs: [9], made: T + 1, at: T + 30 });
    expect(removeFromCollection(list, "bbbbbb", 7, T + 40)).toBe(list);
  });

  it("deletes a collection and remembers when, leaving the others", () => {
    const list = two();
    const { collections, gone } = deleteCollection(list, { old: T - 5 }, "bbbbbb", T + 60);
    expect(collections).toEqual([list[0]]);
    expect(gone).toEqual({ old: T - 5, bbbbbb: T + 60 });
    const same = deleteCollection(list, undefined, "zzzzzz", T + 60);
    expect(same.collections).toBe(list);
    expect(same.gone).toEqual({});
  });

  it("drops a removed bookmark from every collection, touching only those that held it", () => {
    const list = addToCollection(two(), "aaaaaa", 7, T + 10);
    const next = dropFromCollections(list, 7, T + 70);
    expect(next.map((c) => c.ayahs)).toEqual([[], [9]]);
    expect(next.map((c) => c.at)).toEqual([T + 70, T + 70]);
    const once = dropFromCollections(next, 9, T + 80);
    expect(once[0]).toBe(next[0]);
    expect(once[1].at).toBe(T + 80);
    expect(dropFromCollections(once, 9, T + 90)).toBe(once);
  });

  it("orders collections by when they were made, and a collection's ayahs newest bookmark first", () => {
    const list = [
      { id: "bbbbbb", name: "B", ayahs: [], made: T + 5, at: T + 5 },
      { id: "aaaaaa", name: "A", ayahs: [], made: T + 5, at: T + 9 },
      { id: "cccccc", name: "C", ayahs: [], made: T, at: T + 99 },
    ];
    expect(collectionsInOrder(list).map((c) => c.id)).toEqual(["cccccc", "aaaaaa", "bbbbbb"]);
    expect(list[0].id).toBe("bbbbbb");
    expect(collectionsInOrder(null)).toEqual([]);
    const c = { id: "aaaaaa", name: "A", ayahs: [10, 300, 7, 55], made: T, at: T };
    /* 55 is no longer bookmarked, so it is not shown. */
    expect(collectionAyahs(c, [10, 300, 7, 1], { 10: 100, 300: 300, 7: 200 })).toEqual([300, 7, 10]);
    expect(collectionAyahs(null, [10])).toEqual([]);
  });
});
