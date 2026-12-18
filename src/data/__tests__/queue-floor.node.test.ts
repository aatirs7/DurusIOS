import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";

import { newWordsFloor } from "@/engine/books";

import type { Db } from "../client";
import { countUnseen, getDeck, getSpeedWords, hasStudiedBefore, highestBookLesson } from "../drills";
import { buildQueue, countNewAvailable } from "../queue";
import { submitGrade } from "../review";
import * as schema from "../schema";
import { profiles } from "../schema";
import { seedContent } from "../seed";
import { getSettingsFor, updateSettings } from "../settings";

import { NEW_CONTENT } from "./bookFixture";

function freshDb(): Db {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, "..", "..", "..", "drizzle") });
  sqlite.pragma("foreign_keys = ON");
  return db as unknown as Db;
}

/*
  The floor under new words. settings.currentBook is the book new words start
  from: 1 for almost everyone, 2 for somebody who starts at Book 2 already
  knowing Book 1. It bounds the NEW bucket and nothing else.

  The fixture has Book 1 lessons 1 to 3 (cards 1 to 5 and 20), Book 2 lessons
  24 to 26 (cards 30, 31, 32; lesson 25 has none) and one numbers trainer
  card (6).
*/

let seed = 0.613;
const rng = () => (seed = (seed * 9301 + 0.49297) % 1);

const answered = new Date("2026-11-01T09:00:00Z");
const later = new Date("2026-12-15T09:00:00Z");

function learner(currentBook: number) {
  const db = freshDb();
  seedContent(db, NEW_CONTENT);
  const profileId = db.insert(profiles).values({ name: "Learner" }).returning({ id: profiles.id }).get().id;
  updateSettings(db, profileId, { currentLesson: 26, currentBook });
  return { db, profileId };
}

const ids = (rows: { cardId: number }[]) => rows.map((r) => r.cardId).sort((a, b) => a - b);

describe("the floor under new words", () => {
  it("at Book 1 offers new words from every open lesson, as before", () => {
    const { db, profileId } = learner(1);
    const config = getSettingsFor(db, profileId);
    const floor = newWordsFloor(config.currentBook, config.currentLesson);
    expect(floor).toBe(1);

    const queue = buildQueue(db, profileId, { now: later, random: rng });
    expect(queue.every((q) => q.isNew)).toBe(true);
    /* Book cards only, in every open lesson: never the trainer's card 6. */
    expect(ids(queue)).toEqual([1, 2, 3, 4, 5, 20, 30, 31, 32]);

    expect(countNewAvailable(db, profileId, 26, floor)).toBe(9);
    /* The default argument is the old behaviour. */
    expect(countNewAvailable(db, profileId, 26)).toBe(9);
    expect(countUnseen(db, profileId, 26)).toBe(9);
    expect(countNewAvailable(db, profileId, 3)).toBe(6);
  });

  it("at Book 2 offers new words from 24 up only, and still returns Book 1 reviews", () => {
    const { db, profileId } = learner(2);
    /* Two Book 1 cards answered a while ago, so they are due by `later`. */
    for (const cardId of [1, 2]) {
      submitGrade(db, profileId, "device-a", { cardId, direction: "recognition", grade: "good", msToAnswer: 2500 }, { now: answered, random: rng });
    }

    const config = getSettingsFor(db, profileId);
    const floor = newWordsFloor(config.currentBook, config.currentLesson);
    expect(floor).toBe(24);

    const queue = buildQueue(db, profileId, { now: later, random: rng });
    const fresh = queue.filter((q) => q.isNew);
    const due = queue.filter((q) => !q.isNew);

    expect(ids(fresh)).toEqual([30, 31, 32]);
    expect(fresh.every((q) => q.lessonNumber >= 24 && q.lessonNumber <= 26)).toBe(true);
    /* Due reviews are not bounded by the floor. */
    expect(due.length).toBeGreaterThan(0);
    expect(new Set(due.map((q) => q.cardId))).toEqual(new Set([1, 2]));
    expect(due.every((q) => q.lessonNumber === 1 && !q.practice)).toBe(true);

    expect(countNewAvailable(db, profileId, 26, floor)).toBe(3);
    expect(countUnseen(db, profileId, 26, floor)).toBe(3);
  });

  it("is ignored by a chosen set of lessons", () => {
    const { db, profileId } = learner(2);
    const queue = buildQueue(db, profileId, { lessonNumbers: [2], now: later, random: rng });
    expect(ids(queue)).toEqual([3, 4]);
    expect(queue.every((q) => q.isNew)).toBe(true);
  });

  it("does not stop practice going back over Book 1", () => {
    const { db, profileId } = learner(2);
    /* Everything in Book 2 answered, so nothing new is left and nothing is due. */
    for (const cardId of [1, 30, 31, 32]) {
      submitGrade(db, profileId, "device-a", { cardId, direction: "recognition", grade: "good", msToAnswer: 2500 }, { now: answered, random: rng });
    }
    const queue = buildQueue(db, profileId, { now: answered, random: rng });
    expect(queue.length).toBeGreaterThan(0);
    expect(queue.every((q) => q.practice)).toBe(true);
    expect(queue.some((q) => q.cardId === 1)).toBe(true);
  });

  it("never sits above the current lesson's book", () => {
    const { db, profileId } = learner(2);
    /* The lesson moved back into Book 1 (another device, say) and the floor
       on this phone still says Book 2. New words must not dry up. */
    updateSettings(db, profileId, { currentLesson: 2 });
    const queue = buildQueue(db, profileId, { now: later, random: rng });
    expect(ids(queue)).toEqual([1, 2, 3, 4]);
  });
});

describe("what the data says is available", () => {
  it("reads the highest book lesson, and whether earlier books were studied", () => {
    const { db, profileId } = learner(1);
    expect(highestBookLesson(db)).toBe(26);
    expect(highestBookLesson(freshDb())).toBe(0);

    expect(hasStudiedBefore(db, profileId, 24)).toBe(false);
    submitGrade(db, profileId, "device-a", { cardId: 30, direction: "recognition", grade: "good", msToAnswer: 2500 }, { now: answered, random: rng });
    expect(hasStudiedBefore(db, profileId, 24)).toBe(false);
    submitGrade(db, profileId, "device-a", { cardId: 2, direction: "recognition", grade: "good", msToAnswer: 2500 }, { now: answered, random: rng });
    expect(hasStudiedBefore(db, profileId, 24)).toBe(true);
  });

  it("keeps the trainer out of the book's drills and deck", () => {
    const { db, profileId } = learner(1);
    /* Past the trainer's stage number, which the lesson gate alone let in. */
    updateSettings(db, profileId, { currentLesson: 150 });
    expect(getSpeedWords(db, profileId, rng).some((w) => w.cardId === 6)).toBe(false);
    expect(getDeck(db, profileId).some((c) => c.cardId === 6)).toBe(false);
    expect(buildQueue(db, profileId, { now: later, random: rng }).some((q) => q.cardId === 6)).toBe(false);
    /* A named lesson is the caller's choice and is left alone. */
    expect(getDeck(db, profileId, 101).map((c) => c.cardId)).toEqual([6]);
  });
});
