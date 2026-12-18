import type { BundledContent } from "../seed";

/*
  A small stand-in for the bundled lessons, in two cuts, for the tests around a
  second book: seeding, the new-word floor and sync.

  OLD is one book of three lessons and a numbers trainer stage. NEW is what an
  update with a second book looks like: the same ids with two corrections,
  lessons 24 to 26 (25 is a revision lesson with no cards), and one bundled
  card that lands on a place a hand pasted card may already hold.

  Content only. Each test opens its own database, because better-sqlite3 may
  only be imported from a *.node.test.ts file.
*/

const lesson = (id: number, number: number, deck = "book") => ({
  id,
  number,
  titleAr: `درس ${number}`,
  titleEn: `Lesson title ${number}`,
  grammarNote: number === 25 ? "Go back over the last two lessons." : null,
  deck,
});

const card = (id: number, lessonId: number, arabic: string, english: string) => ({
  id,
  lessonId,
  type: "vocab",
  arabic,
  english,
  transliteration: null,
  gender: null,
  plural: null,
  note: null,
});

/* The word the pasted card and a later bundled card both claim, in lesson 3. */
export const CONTESTED = "نَجْمٌ";

export const OLD_CONTENT: BundledContent = {
  version: 1,
  lessons: [lesson(1, 1), lesson(2, 2), lesson(3, 3), lesson(47, 101, "numbers")],
  cards: [
    card(1, 1, "بَيْتٌ", "house"),
    card(2, 1, "مَسْجِدٌ", "mosque"),
    card(3, 2, "كِتَابٌ", "boook"),
    card(4, 2, "قَلَمن", "pen"),
    card(5, 3, "بَابٌ", "door"),
    card(6, 47, "وَاحِدٌ", "one"),
  ],
};

export const NEW_CONTENT: BundledContent = {
  version: 2,
  lessons: [...OLD_CONTENT.lessons, lesson(60, 24), lesson(61, 25), lesson(62, 26)],
  cards: [
    card(1, 1, "بَيْتٌ", "house"),
    card(2, 1, "مَسْجِدٌ", "mosque"),
    /* The English corrected. */
    card(3, 2, "كِتَابٌ", "book"),
    /* The Arabic corrected, same id. */
    card(4, 2, "قَلَمٌ", "pen"),
    card(5, 3, "بَابٌ", "door"),
    card(6, 47, "وَاحِدٌ", "one"),
    /* Same lesson and Arabic as the pasted card, under its own id. */
    card(20, 3, CONTESTED, "star"),
    card(30, 60, "طَالِبٌ", "student"),
    card(31, 60, "مُدَرِّسٌ", "teacher"),
    card(32, 62, "سُوقٌ", "market"),
  ],
};
