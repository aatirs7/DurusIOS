import Database from "better-sqlite3";
import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";

import type { ParsedCard } from "@/engine/parseCards";

import type { Db } from "../client";
import { highestBookLesson, listLessons } from "../drills";
import { addPastedCards } from "../paste";
import { submitGrade } from "../review";
import * as schema from "../schema";
import { cardStates, cards, lessons, meta, profiles, reviews } from "../schema";
import { seedContent } from "../seed";

import { CONTESTED, NEW_CONTENT, OLD_CONTENT } from "./bookFixture";

function freshDb(): Db {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, "..", "..", "..", "drizzle") });
  sqlite.pragma("foreign_keys = ON");
  return db as unknown as Db;
}

/*
  The rehearsal for a content update landing on a phone with history: an old
  bundle, a learner who has answered cards and pasted one of their own, then a
  new bundle with corrections and a second book. This runs inside the boot
  gate on somebody's progress, so nothing may throw and nothing may be lost.
*/

let seed = 0.271;
const rng = () => (seed = (seed * 9301 + 0.49297) % 1);

const pasted: ParsedCard = {
  line: 1,
  arabic: CONTESTED,
  english: "a star",
  transliteration: null,
  type: "vocab",
  gender: null,
  plural: null,
  note: null,
  warning: null,
};

function learnerOnOldBundle() {
  const db = freshDb();
  expect(seedContent(db, OLD_CONTENT)).toMatchObject({ ran: true, lessons: 4, cards: 6, skipped: 0 });
  const profileId = db.insert(profiles).values({ name: "Learner" }).returning({ id: profiles.id }).get().id;

  const when = new Date("2026-11-01T09:00:00Z");
  for (const cardId of [1, 3, 4]) {
    submitGrade(db, profileId, "device-a", { cardId, direction: "recognition", grade: "good", msToAnswer: 2500 }, { now: when, random: rng });
  }

  /* A card typed in by hand, under an id the phone minted for itself. */
  expect(addPastedCards(db, 3, [pasted])).toEqual({ inserted: 1, skipped: 0 });
  const pastedId = db.select({ id: cards.id }).from(cards).where(eq(cards.arabic, CONTESTED)).get()!.id;
  submitGrade(db, profileId, "device-a", { cardId: pastedId, direction: "recognition", grade: "good", msToAnswer: 2500 }, { now: when, random: rng });

  return { db, profileId, pastedId };
}

const history = (db: Db) => ({
  states: db.select().from(cardStates).orderBy(asc(cardStates.cardId)).all(),
  reviews: db.select().from(reviews).orderBy(asc(reviews.id)).all(),
});

const cardById = (db: Db, id: number) => db.select().from(cards).where(eq(cards.id, id)).get();

describe("a new bundle on a phone that has history", () => {
  it("corrects cards in place, adds the second book, and keeps every answer", () => {
    const { db, pastedId } = learnerOnOldBundle();
    const before = history(db);
    expect(before.states.length).toBeGreaterThanOrEqual(4);
    expect(highestBookLesson(db)).toBe(3);

    let result: ReturnType<typeof seedContent> | undefined;
    expect(() => {
      result = seedContent(db, NEW_CONTENT);
    }).not.toThrow();
    /* One bundled card stood aside for the pasted one. */
    expect(result).toMatchObject({ ran: true, lessons: 7, cards: 9, skipped: 1 });

    /* States and reviews are untouched, row for row. */
    expect(history(db)).toEqual(before);

    /* The corrections landed on the same ids. */
    expect(cardById(db, 3)).toMatchObject({ lessonId: 2, arabic: "كِتَابٌ", english: "book" });
    expect(cardById(db, 4)).toMatchObject({ lessonId: 2, arabic: "قَلَمٌ", english: "pen" });

    /* The pasted card is still there under its own id; the bundled twin was
       left out instead of failing the seed. */
    expect(cardById(db, pastedId)).toMatchObject({ lessonId: 3, arabic: CONTESTED, english: "a star" });
    expect(pastedId).not.toBe(20);
    expect(cardById(db, 20)).toBeUndefined();

    /* The second book is there, with its revision lesson holding no cards. */
    expect(highestBookLesson(db)).toBe(26);
    const rows = db.select().from(lessons).where(eq(lessons.deck, "book")).orderBy(asc(lessons.number)).all();
    expect(rows.map((l) => l.number)).toEqual([1, 2, 3, 24, 25, 26]);
    expect(db.select().from(cards).where(eq(cards.lessonId, 60)).all()).toHaveLength(2);
    expect(db.select().from(cards).where(eq(cards.lessonId, 61)).all()).toHaveLength(0);
    expect(db.select().from(cards).where(eq(cards.lessonId, 62)).all()).toHaveLength(1);

    /* Nothing was deleted: the six old cards, the pasted one, three new. */
    expect(db.select().from(cards).all()).toHaveLength(10);

    expect(db.select().from(meta).where(eq(meta.key, "contentVersion")).get()?.value).toBe("2");
  });

  it("is a no-op once the version has been applied", () => {
    const { db } = learnerOnOldBundle();
    seedContent(db, NEW_CONTENT);
    const once = db.select().from(cards).orderBy(asc(cards.id)).all();
    expect(seedContent(db, NEW_CONTENT)).toEqual({ ran: false, lessons: 0, cards: 0, skipped: 0 });
    expect(seedContent(db, OLD_CONTENT).ran).toBe(false);
    expect(db.select().from(cards).orderBy(asc(cards.id)).all()).toEqual(once);
  });

  it("lists a revision lesson with no cards", () => {
    const { db, profileId } = learnerOnOldBundle();
    seedContent(db, NEW_CONTENT);
    const revision = listLessons(db, profileId).find((l) => l.number === 25);
    expect(revision).toMatchObject({ total: 0, seen: 0 });
  });

  it("lets two cards trade places without failing", () => {
    const db = freshDb();
    seedContent(db, OLD_CONTENT);
    /* Cards 1 and 2 share a lesson and swap their Arabic: each wants the
       place the other holds, so neither can move. Both stay as they were. */
    const swapped = {
      ...OLD_CONTENT,
      version: 2,
      cards: OLD_CONTENT.cards.map((c) =>
        c.id === 1 ? { ...c, arabic: "مَسْجِدٌ" } : c.id === 2 ? { ...c, arabic: "بَيْتٌ" } : c,
      ),
    };
    expect(seedContent(db, swapped)).toMatchObject({ ran: true, skipped: 2 });
    expect(cardById(db, 1)?.arabic).toBe("بَيْتٌ");
    expect(cardById(db, 2)?.arabic).toBe("مَسْجِدٌ");
  });

  it("moves a card into a place another card has just left", () => {
    const db = freshDb();
    seedContent(db, OLD_CONTENT);
    /* Card 2 takes card 1's old word, listed BEFORE card 1 moves off it. */
    const chained = {
      ...OLD_CONTENT,
      version: 2,
      cards: [
        { ...OLD_CONTENT.cards[1], arabic: "بَيْتٌ" },
        { ...OLD_CONTENT.cards[0], arabic: "دَارٌ" },
        ...OLD_CONTENT.cards.slice(2),
      ],
    };
    expect(seedContent(db, chained)).toMatchObject({ ran: true, skipped: 0 });
    expect(cardById(db, 1)?.arabic).toBe("دَارٌ");
    expect(cardById(db, 2)?.arabic).toBe("بَيْتٌ");
  });

  it("seeds the bundled asset by default, two books, 54 lessons", () => {
    const db = freshDb();
    expect(seedContent(db).ran).toBe(true);
    expect(highestBookLesson(db)).toBe(54);
  });
});

describe("sync after a bundle that adds cards", () => {
  it("clears the cursor so history for the new cards is pulled again", () => {
    const { db, profileId } = learnerOnOldBundle();
    db.insert(schema.syncState).values({ profileId, cursor: "412" }).onConflictDoUpdate({ target: schema.syncState.profileId, set: { cursor: "412" } }).run();
    seedContent(db, NEW_CONTENT);
    expect(db.select().from(schema.syncState).where(eq(schema.syncState.profileId, profileId)).get()?.cursor).toBeNull();
  });

  it("leaves the cursor alone when a bundle only corrects cards", () => {
    const { db, profileId } = learnerOnOldBundle();
    db.insert(schema.syncState).values({ profileId, cursor: "412" }).onConflictDoUpdate({ target: schema.syncState.profileId, set: { cursor: "412" } }).run();
    seedContent(db, { ...OLD_CONTENT, version: OLD_CONTENT.version + 1 });
    expect(db.select().from(schema.syncState).where(eq(schema.syncState.profileId, profileId)).get()?.cursor).toBe("412");
  });
});
