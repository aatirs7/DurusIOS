import { bookmarksNewestFirst } from "./bookmarks";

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
