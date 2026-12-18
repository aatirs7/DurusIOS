import { and, asc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";

import { newWordsFloor } from "@/engine/books";
import { pickDistractors } from "@/engine/distractors";
import { tilesFor, type Tile } from "@/engine/letters";
import { modeFor, type Mode } from "@/engine/modes";

import type { Db } from "./client";
import { getSettingsFor } from "./settings";
import { cardStates, cardSuspensions, cards, lessons } from "./schema";

export type QueueItem = {
  cardId: number;
  direction: "recognition" | "production";
  lessonNumber: number;
  arabic: string;
  english: string;
  transliteration: string | null;
  type: "vocab" | "phrase";
  gender: "m" | "f" | null;
  plural: string | null;
  note: string | null;
  ease: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  isNew: boolean;
  /*
    Drawn because nothing was due, rather than because it was. A correct answer
    on one of these does not move the schedule.
  */
  practice: boolean;
};

/*
  Everything the session needs to ask one question. Distractors come from the
  same lessons, so a wrong option is always a word that could plausibly have
  been the answer.
*/
export type Question = QueueItem & {
  mode: Mode;
  /* Four options for choice mode, already shuffled, one of them right. Empty
     for the other modes. */
  options: { arabic: string; english: string }[];
  /* Shuffled letters for assemble mode. Empty otherwise. */
  tiles: Tile[];
};

/* Shuffle within a bucket. Never across buckets. */
function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/*
  Suspension moved off card_states into its own table, so card_states could stay
  a pure fold over reviews. Every read that used to say
  eq(cardStates.suspended, false) says this instead.
*/
function notSuspended(profileId: number) {
  return sql`not exists (
    select 1 from ${cardSuspensions}
     where ${cardSuspensions.profileId} = ${profileId}
       and ${cardSuspensions.cardId} = ${cardStates.cardId}
       and ${cardSuspensions.deletedAt} is null
  )`;
}

/*
  Due cards. With a deck, only that deck's: Learn's Arabic Course card counts
  the book alone, so numbers trainer and Quranic Words dues (which the book's
  review never draws) cannot inflate it. Without one, every deck, as before.
*/
export function countDue(
  db: Db,
  profileId: number,
  now = new Date(),
  deck?: "book" | "numbers" | "words",
): number {
  const row = db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(cardStates)
    .innerJoin(cards, eq(cards.id, cardStates.cardId))
    .innerJoin(lessons, eq(lessons.id, cards.lessonId))
    .where(
      and(
        eq(cardStates.profileId, profileId),
        lte(cardStates.dueAt, now),
        notSuspended(profileId),
        deck ? eq(lessons.deck, deck) : undefined,
      ),
    )
    .get();
  return row?.count ?? 0;
}

/*
  New words waiting in the book: no state yet, in a lesson that is open, and
  not before `floor`, the first lesson new words are drawn from (see
  newWordsFloor in engine/books). The floor is 1 unless the learner started at
  a later book and said they already know the earlier ones.
*/
export function countNewAvailable(
  db: Db,
  profileId: number,
  currentLesson: number,
  floor = 1,
): number {
  const row = db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(cards)
    .innerJoin(lessons, eq(cards.lessonId, lessons.id))
    .leftJoin(
      cardStates,
      and(
        eq(cardStates.cardId, cards.id),
        eq(cardStates.direction, "recognition"),
        eq(cardStates.profileId, profileId),
      ),
    )
    .where(
      and(
        eq(lessons.deck, "book"),
        gte(lessons.number, floor),
        lte(lessons.number, currentLesson),
        isNull(cardStates.cardId),
      ),
    )
    .get();
  return row?.count ?? 0;
}

/*
  Bucket order, per the spec:
    1. lapsed cards from earlier this session, handled in the client
    2. cards where dueAt <= now, oldest first, capped at maxReviews
    3. new cards from lessons floor..currentLesson with no state row,
       capped at newPerDay. The floor is the first lesson of the book new
       words start from (settings.currentBook), 1 for almost everyone.

  The relearn bucket lives in the session component rather than here, because
  "earlier this session" is not a database fact.
*/
export function buildQueue(
  db: Db,
  profileId: number,
  options: {
    lessonNumbers?: number[];
    /*
      Which deck to draw from. Defaults to the book, so every existing caller
      means what it meant before and forgetting the argument can never
      accidentally pull the numbers trainer into an ordinary review.
    */
    deck?: "book" | "numbers";
    now?: Date;
    random?: () => number;
  } = {},
): QueueItem[] {
  const now = options.now ?? new Date();
  const random = options.random ?? Math.random;
  const config = getSettingsFor(db, profileId);

  /*
    A chosen set of lessons, or everything the class has covered.

    A set rather than a single number, because "revise lessons 3 and 7 before
    the test" is the actual request - one lesson at a time was only ever the
    simplest case of it. An empty array means the same as no array: the
    scheduler picks across everything open.
  */
  const deck = options.deck ?? "book";
  const chosen = options.lessonNumbers?.filter((n) => Number.isInteger(n)) ?? [];
  /*
    The book's deck, and only the book's.

    The numbers trainer's stages are lesson rows too, so without this they
    would be drawn into an ordinary review - which is the one thing the
    trainer must not do. The filter rides on a join that is already here to
    read lessons.number, so it costs nothing.
  */
  const lessonFilter = and(
    eq(lessons.deck, deck),
    chosen.length
      ? inArray(lessons.number, chosen)
      /*
        currentLesson bounds the BOOK only. The trainer sits outside lesson
        gating - its content is scattered across Book 1 lesson 20 and Book 2,
        so gating it to the class would leave it half taught for most of the
        course - and its own stage unlocking is what orders it instead.
      */
      : deck === "numbers"
        ? undefined
        : lte(lessons.number, config.currentLesson),
  );

  /*
    New words also have a floor: the first lesson of the book the learner said
    new words start from. Somebody who joins at Book 2 already knowing Book 1
    should not be handed Book 1 as new.

    Only the NEW bucket is bounded. A Book 1 card that has been answered is
    still due when it is due, and still comes up in practice. A chosen set of
    lessons ("Drill this lesson") ignores the floor, because the learner asked
    for those lessons by name. The numbers trainer has no books.
  */
  const newFilter =
    chosen.length || deck !== "book"
      ? lessonFilter
      : and(
          lessonFilter,
          gte(lessons.number, newWordsFloor(config.currentBook, config.currentLesson)),
        );

  /*
    Which direction to ask in.

    Both is the default and is what the scheduler wants: recognition and
    production are scheduled apart because reading a word and recalling it are
    different skills. Narrowing filters what the queue DRAWS and changes
    nothing about what is scheduled - so a day spent on production only leaves
    the recognition side exactly where it was, still due, waiting.

    New cards are recognition by construction, so a production-only session
    correctly offers none of them: a word you have never seen cannot be
    produced.
  */
  const directionFilter =
    config.drillDirection === "both"
      ? undefined
      : eq(cardStates.direction, config.drillDirection);

  const dueRows = db
    .select({
      cardId: cards.id,
      direction: cardStates.direction,
      lessonNumber: lessons.number,
      arabic: cards.arabic,
      english: cards.english,
      transliteration: cards.transliteration,
      type: cards.type,
      gender: cards.gender,
      plural: cards.plural,
      note: cards.note,
      ease: cardStates.ease,
      intervalDays: cardStates.intervalDays,
      repetitions: cardStates.repetitions,
      lapses: cardStates.lapses,
    })
    .from(cardStates)
    .innerJoin(cards, eq(cardStates.cardId, cards.id))
    .innerJoin(lessons, eq(cards.lessonId, lessons.id))
    .where(
      and(
        eq(cardStates.profileId, profileId),
        lte(cardStates.dueAt, now),
        notSuspended(profileId),
        lessonFilter,
        directionFilter,
      ),
    )
    .orderBy(asc(cardStates.dueAt))
    .limit(config.maxReviews)
    .all();

  /*
    New cards are recognition only, so a production-only session skips them
    entirely rather than introducing words in a direction they cannot be
    answered in.
  */
  const newRows = config.drillDirection === "production" ? [] : db
    .select({
      cardId: cards.id,
      lessonNumber: lessons.number,
      arabic: cards.arabic,
      english: cards.english,
      transliteration: cards.transliteration,
      type: cards.type,
      gender: cards.gender,
      plural: cards.plural,
      note: cards.note,
    })
    .from(cards)
    .innerJoin(lessons, eq(cards.lessonId, lessons.id))
    .leftJoin(
      cardStates,
      and(
        eq(cardStates.cardId, cards.id),
        eq(cardStates.direction, "recognition"),
        eq(cardStates.profileId, profileId),
      ),
    )
    .where(and(newFilter, isNull(cardStates.cardId)))
    /* Insertion order, which follows the content asset's order, which follows
       the book. This is what makes new words arrive in book order. */
    .orderBy(asc(cards.id))
    .limit(config.newPerDay)
    .all();

  const due: QueueItem[] = dueRows.map((r) => ({
    ...r,
    isNew: false,
    practice: false,
  }));

  const fresh: QueueItem[] = newRows.map((r) => ({
    ...r,
    direction: "recognition" as const,
    ease: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    isNew: true,
    practice: false,
  }));

  if (due.length > 0 || fresh.length > 0) {
    return [...shuffle(due, random), ...shuffle(fresh, random)];
  }

  /*
    Nothing is due and there is nothing new left, so fall back to going over the
    lessons already open.

    This is practice, not the schedule running early. A correct answer here
    leaves the card's interval alone, because acing a word you were not asked
    for should not push it a month further out. A wrong one still counts, since
    a word you have just failed does need to come back sooner whenever you found
    that out.
  */
  const practiceRows = db
    .select({
      cardId: cards.id,
      direction: cardStates.direction,
      lessonNumber: lessons.number,
      arabic: cards.arabic,
      english: cards.english,
      transliteration: cards.transliteration,
      type: cards.type,
      gender: cards.gender,
      plural: cards.plural,
      note: cards.note,
      ease: cardStates.ease,
      intervalDays: cardStates.intervalDays,
      repetitions: cardStates.repetitions,
      lapses: cardStates.lapses,
    })
    .from(cardStates)
    .innerJoin(cards, eq(cardStates.cardId, cards.id))
    .innerJoin(lessons, eq(cards.lessonId, lessons.id))
    .where(
      and(
        eq(cardStates.profileId, profileId),
        notSuspended(profileId),
        lessonFilter,
        directionFilter,
      ),
    )
    .orderBy(asc(cardStates.dueAt))
    .limit(config.maxReviews)
    .all();

  return shuffle(
    practiceRows.map((r) => ({ ...r, isNew: false, practice: true })),
    random,
  );
}

/*
  Turns a queue into questions. One extra read for the distractor pool, rather
  than one per card.
*/
export function buildQuestions(
  db: Db,
  queue: QueueItem[],
  lessonNumbers: number[],
  random: () => number = Math.random,
  /* From settings. Skips the choice rung so a card is typed or assembled from
     its first sighting. */
  typingOnly = false,
): Question[] {
  if (queue.length === 0) return [];

  const pool = db
    .select({ arabic: cards.arabic, english: cards.english, type: cards.type })
    .from(cards)
    .innerJoin(lessons, eq(cards.lessonId, lessons.id))
    /* No deck filter, on purpose: the numbers trainer drills through here too
       and names its own stages. The caller says which lessons. */
    .where(inArray(lessons.number, lessonNumbers))
    .all();

  return queue.map((item) => {
    const mode = modeFor(
      { type: item.type, repetitions: item.repetitions },
      item.direction,
      { typingOnly },
    );

    if (mode === "assemble") {
      return { ...item, mode, options: [], tiles: tilesFor(item.arabic, random) };
    }

    if (mode !== "choice") return { ...item, mode, options: [], tiles: [] };

    /*
      Distractors match the card's own type, and are then CHOSEN rather than
      shuffled - see engine/distractors.ts. Taking the first three at random
      left two ways to be right without knowing the word: a sentence among
      three single words is obvious by shape, and a sentence about a dog next
      to three that are not turns the question into "find the word dog".
    */
    const candidates = pool.filter(
      (c) => c.type === item.type && c.english !== item.english,
    );

    const picked = pickDistractors(item.english, candidates, 3, random);

    const options = shuffle(
      [
        { arabic: item.arabic, english: item.english },
        ...picked.map((c) => ({ arabic: c.arabic, english: c.english })),
      ],
      random,
    );

    return { ...item, mode, options, tiles: [] };
  });
}
