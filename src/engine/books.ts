/*
  The books of the course, and how a lesson number maps onto them.

  lessons.number is unique across the whole database, so a second book cannot
  restart at 1. Book lessons are numbered straight through instead: Book 1 is
  1 to 23, Book 2 is 24 to 54 (Book 2 lesson k is number 23 + k). Everything
  that gates on settings.currentLesson keeps working, because the numbers stay
  contiguous and stay below the numbers trainer (101 up) and the Quranic Words
  stages (200 up).

  The number is what the database, the routes and the settings hold. This file
  is the one place that turns it into what a learner reads: "Lesson 5", or
  "Book 2, Lesson 5" once a second book is on the phone.

  Pure. What is actually available comes from the data (the highest book
  lesson in the database), and is passed in where it matters.
*/

export type Book = { book: number; first: number; count: number };

export const BOOKS: readonly Book[] = [
  { book: 1, first: 1, count: 23 },
  { book: 2, first: 24, count: 31 },
];

const FIRST_BOOK = BOOKS[0];
const LAST_BOOK = BOOKS[BOOKS.length - 1];

export type BookPlace = {
  book: number;
  /* 1 based, within the book. */
  lesson: number;
  first: number;
  count: number;
};

function whole(n: number): number {
  return Number.isFinite(n) ? Math.trunc(n) : 1;
}

/* The book a number sits in, or undefined when it is in none of them (the
   numbers trainer, the Quranic Words stages, anything not a book lesson). */
function find(number: number): Book | undefined {
  const n = whole(number);
  return BOOKS.find((b) => n >= b.first && n < b.first + b.count);
}

/* True for a number inside one of the books. */
export function isBookLesson(number: number): boolean {
  return find(number) !== undefined;
}

/*
  Where a lesson number sits. Never throws: a number below the first book
  reads as its first lesson, and one past the last book as that book's last.
*/
export function bookOf(number: number): BookPlace {
  const n = whole(number);
  const b = find(n) ?? (n < FIRST_BOOK.first ? FIRST_BOOK : LAST_BOOK);
  const lesson = Math.min(b.count, Math.max(1, n - b.first + 1));
  return { book: b.book, lesson, first: b.first, count: b.count };
}

function bookEntry(book: number): Book {
  return BOOKS.find((b) => b.book === whole(book)) ?? (whole(book) < FIRST_BOOK.book ? FIRST_BOOK : LAST_BOOK);
}

/* The first lesson number of a book. An unknown book reads as the nearest. */
export function firstOfBook(book: number): number {
  return bookEntry(book).first;
}

/* The global lesson number for a lesson within a book, kept inside the book. */
export function lessonNumber(book: number, lessonInBook: number): number {
  const b = bookEntry(book);
  return b.first + Math.min(b.count, Math.max(1, whole(lessonInBook))) - 1;
}

/*
  How many books have lessons, given the highest book lesson in the database.
  One while only Book 1 is bundled.
*/
export function booksAvailable(highest: number): number {
  return BOOKS.filter((b) => whole(highest) >= b.first).length || 1;
}

/* How many of a book's lessons exist, given the highest book lesson. */
export function lessonsAvailableIn(book: number, highest: number): number {
  const b = bookEntry(book);
  return Math.min(b.count, Math.max(0, whole(highest) - b.first + 1));
}

/*
  What a learner reads for a lesson number.

  "Lesson 5" while one book is all there is, so nothing changes for anyone
  until a second book arrives. "Book 2, Lesson 5" once it has. `highest` is
  the highest book lesson available; left out, the number itself decides, so
  a Book 2 lesson is always named with its book.

  A number outside every book (a numbers trainer stage, say) is left as it is.
*/
export function lessonLabel(number: number, highest: number = number): string {
  if (!isBookLesson(number)) return `Lesson ${number}`;
  const at = bookOf(number);
  const many = at.book > 1 || booksAvailable(highest) > 1;
  return many ? `Book ${at.book}, Lesson ${at.lesson}` : `Lesson ${at.lesson}`;
}

/*
  The first lesson new words are drawn from.

  settings.currentBook is "the book new words start from". It never leaves the
  phone, and settings.currentLesson does, so another device can move the lesson
  back into an earlier book while the floor here still names a later one. The
  floor is therefore never later than the book of the current lesson, or there
  would be no new words at all.
*/
export function newWordsFloor(currentBook: number | null | undefined, currentLesson: number): number {
  const at = bookOf(currentLesson).book;
  return firstOfBook(Math.min(Math.max(1, whole(currentBook ?? 1)), at));
}
