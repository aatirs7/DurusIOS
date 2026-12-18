import {
  BOOKS,
  bookOf,
  booksAvailable,
  firstOfBook,
  isBookLesson,
  lessonLabel,
  lessonNumber,
  lessonsAvailableIn,
  newWordsFloor,
} from "./books";

describe("books", () => {
  it("numbers the books straight through with no gap", () => {
    for (let i = 1; i < BOOKS.length; i += 1) {
      expect(BOOKS[i].first).toBe(BOOKS[i - 1].first + BOOKS[i - 1].count);
    }
    expect(BOOKS[BOOKS.length - 1].first + BOOKS[BOOKS.length - 1].count).toBeLessThanOrEqual(101);
  });

  it("places a number in its book", () => {
    expect(bookOf(1)).toEqual({ book: 1, lesson: 1, first: 1, count: 23 });
    expect(bookOf(23)).toEqual({ book: 1, lesson: 23, first: 1, count: 23 });
    expect(bookOf(24)).toEqual({ book: 2, lesson: 1, first: 24, count: 31 });
    expect(bookOf(54)).toEqual({ book: 2, lesson: 31, first: 24, count: 31 });
  });

  it("clamps instead of throwing", () => {
    expect(bookOf(0)).toMatchObject({ book: 1, lesson: 1 });
    expect(bookOf(-5)).toMatchObject({ book: 1, lesson: 1 });
    expect(bookOf(60)).toMatchObject({ book: 2, lesson: 31 });
    expect(bookOf(Number.NaN)).toMatchObject({ book: 1, lesson: 1 });
    expect(firstOfBook(0)).toBe(1);
    expect(firstOfBook(9)).toBe(24);
  });

  it("turns a book and a lesson back into the number", () => {
    expect(lessonNumber(1, 5)).toBe(5);
    expect(lessonNumber(2, 1)).toBe(24);
    expect(lessonNumber(2, 5)).toBe(28);
    expect(lessonNumber(2, 99)).toBe(54);
    expect(lessonNumber(1, 0)).toBe(1);
    for (const n of [1, 12, 23, 24, 40, 54]) {
      const at = bookOf(n);
      expect(lessonNumber(at.book, at.lesson)).toBe(n);
    }
  });

  it("knows the first lesson of each book", () => {
    expect(firstOfBook(1)).toBe(1);
    expect(firstOfBook(2)).toBe(24);
  });

  it("counts what is available from the highest lesson on the phone", () => {
    expect(booksAvailable(0)).toBe(1);
    expect(booksAvailable(23)).toBe(1);
    expect(booksAvailable(24)).toBe(2);
    expect(booksAvailable(54)).toBe(2);
    expect(lessonsAvailableIn(1, 23)).toBe(23);
    expect(lessonsAvailableIn(2, 23)).toBe(0);
    expect(lessonsAvailableIn(2, 26)).toBe(3);
    expect(lessonsAvailableIn(1, 26)).toBe(23);
    expect(lessonsAvailableIn(2, 99)).toBe(31);
  });

  it("says Lesson N while one book is all there is", () => {
    expect(lessonLabel(5, 23)).toBe("Lesson 5");
    expect(lessonLabel(23, 23)).toBe("Lesson 23");
    expect(lessonLabel(4)).toBe("Lesson 4");
  });

  it("names the book once a second one is available", () => {
    expect(lessonLabel(5, 26)).toBe("Book 1, Lesson 5");
    expect(lessonLabel(28, 54)).toBe("Book 2, Lesson 5");
    expect(lessonLabel(28)).toBe("Book 2, Lesson 5");
  });

  it("leaves numbers outside every book alone", () => {
    expect(isBookLesson(101)).toBe(false);
    expect(isBookLesson(24)).toBe(true);
    expect(lessonLabel(101, 54)).toBe("Lesson 101");
    expect(lessonLabel(200)).toBe("Lesson 200");
  });

  it("starts new words from the chosen book, never past the current lesson's book", () => {
    expect(newWordsFloor(1, 10)).toBe(1);
    expect(newWordsFloor(1, 26)).toBe(1);
    expect(newWordsFloor(2, 26)).toBe(24);
    /* The lesson synced back into Book 1 while the floor stayed at Book 2. */
    expect(newWordsFloor(2, 10)).toBe(1);
    expect(newWordsFloor(undefined, 26)).toBe(1);
    expect(newWordsFloor(null, 26)).toBe(1);
    expect(newWordsFloor(0, 26)).toBe(1);
  });
});
