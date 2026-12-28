import { and, asc, eq, isNull, lte, sql } from "drizzle-orm";

import {
  floorPercent,
  gradeWordChoice,
  knownAlongPath,
  pathPrefix,
  pickMeaningDistractors,
  pickNewCards,
  surahsCoverage,
  type MeaningOption,
} from "@/engine/words";
import { useWordsKnown } from "@/state/wordsKnown";

import type { Db } from "./client";
import { submitGrade } from "./review";
import { cardStates, cardSuspensions, cards, lessons, reviews } from "./schema";
import {
  PATH_AYAH_WEIGHTS,
  PATH_CARD_IDS,
  PATH_WORD_WEIGHTS,
  WORDS,
  canShowGloss,
  lemmaForCard,
  stageFor,
  type WordsLemma,
  type WordsStage,
} from "./wordsContent";
import { coverageFor, surahCards, surahCounts, type WordsCoverage } from "./wordsMap";

/*
  Reading the Quranic Words track.

  A stage is a lesson row with deck "words" and a lemma is a card, so this is
  ordinary SQL over the ordinary tables, the way src/data/numbers.ts reads the
  numbers trainer. Everything the tables cannot hold (groups, forms, anchors,
  the coverage curves) comes from the bundled content, keyed by card id.

  Coverage is exact: every word of the Quran is checked against the per-word
  table (src/data/wordsMap.ts). A word counts when its card is known and every
  parsing skill joined to it has been taught, and a stage's skills are taught
  by its intro, which comes with the first word of that stage the learner
  meets (whether on the path or from a surah). Only if the table does not
  match this build's cards does it fall back to the precomputed path curve.

  Recognition only. The track's goal is reception (spec 7.2), so it never
  draws production, and submitGrade does not create production rows for it.
*/

/* What "known" means for coverage: two correct recognitions, the same bar the
   numbers trainer and the book's production unlock use. */
export const KNOWN_REPS = 2;

/* About five new words a day (spec 7.1). */
export const NEW_PER_DAY = 5;
/* How many words one practice round asks. */
export const PRACTICE_SIZE = 12;

/* Past this many due reviews, new words pause on their own. Calm, not a
   penalty: the Start button simply brings reviews. */
export const PAUSE_NEW_AT_DUE = 40;

const MAX_REVIEWS = 100;

/*
  Words tested out of (testRounds) all come due in the same few days: a stage
  or ten at once would be 100 reviews a day for a week, and no new words. So
  until a tested word has had its first review, it comes back at most this
  many to a session, after the ordinary reviews, and does not count toward
  the pause. The rest simply wait their turn.
*/
export const TESTED_PER_SESSION = 15;
/* A test's two answers fall within one sitting; a lesson's two correct ones are a day apart. */
const ONE_SITTING_MS = 6 * 3_600_000;

function wordsDeck() {
  return eq(lessons.deck, "words");
}

function notSuspended(profileId: number) {
  return sql`not exists (
    select 1 from ${cardSuspensions}
     where ${cardSuspensions.profileId} = ${profileId}
       and ${cardSuspensions.cardId} = ${cards.id}
       and ${cardSuspensions.deletedAt} is null
  )`;
}

type StateRow = { cardId: number; repetitions: number; dueAt: Date };

function recognitionStates(db: Db, profileId: number): StateRow[] {
  return db
    .select({ cardId: cardStates.cardId, repetitions: cardStates.repetitions, dueAt: cardStates.dueAt })
    .from(cardStates)
    .innerJoin(cards, eq(cards.id, cardStates.cardId))
    .innerJoin(lessons, eq(lessons.id, cards.lessonId))
    .where(and(eq(cardStates.profileId, profileId), eq(cardStates.direction, "recognition"), wordsDeck()))
    .all();
}

export type WordsStageView = WordsStage & {
  items: number;
  introduced: number;
  learned: number;
};

export type WordsProgress = {
  prefix: number;
  /* Whole percent of the Quran's words known, rounded down. */
  percent: number;
  followable: number;
  stages: WordsStageView[];
  due: number;
  /* Seeded? False only if the words seed failed, so the page can stay quiet. */
  ready: boolean;
  /* The exact per-word figures, or null on the curve fallback. */
  coverage: WordsCoverage | null;
  /* Cards known (KNOWN_REPS correct) and cards met at all. */
  known: ReadonlySet<number>;
  introduced: ReadonlySet<number>;
};

/*
  What the learner knows: cards with KNOWN_REPS correct recognitions, and the
  parsing skills of every stage they have started (a stage's intro teaches
  them, before its first word).
*/
export function wordsKnowledge(db: Db, profileId: number) {
  const states = recognitionStates(db, profileId);
  const known = new Set(states.filter((s) => s.repetitions >= KNOWN_REPS).map((s) => s.cardId));
  const introduced = new Set(states.map((s) => s.cardId));
  const stagesStarted = new Set<number>();
  for (const id of introduced) {
    const l = lemmaForCard(id);
    if (l) stagesStarted.add(l.stage);
  }
  const taught = new Set(WORDS.stages.filter((st) => stagesStarted.has(st.stage)).flatMap((st) => st.skills));
  return { states, known, introduced, taught };
}

/* Hands the current knowledge to Read and the Map (src/state/wordsKnown.ts). */
export function refreshWordsKnown(db: Db, profileId: number): void {
  const { known, introduced, taught } = wordsKnowledge(db, profileId);
  useWordsKnown.getState().publish({
    started: introduced.size > 0,
    known: [...known].sort((a, b) => a - b),
    taught: [...taught].sort((a, b) => a - b),
  });
}

export function wordsProgress(db: Db, profileId: number, now = new Date()): WordsProgress {
  const { states, known, introduced, taught } = wordsKnowledge(db, profileId);
  const due = states.filter((s) => s.dueAt.getTime() <= now.getTime()).length;

  const seeded = db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(cards)
    .innerJoin(lessons, eq(lessons.id, cards.lessonId))
    .where(wordsDeck())
    .get();

  const prefix = pathPrefix(PATH_CARD_IDS, known);
  const stages = WORDS.stages.map((st) => {
    const ids = PATH_CARD_IDS.slice(st.firstPosition - 1, st.lastPosition);
    return {
      ...st,
      items: ids.length,
      introduced: ids.filter((id) => introduced.has(id)).length,
      learned: ids.filter((id) => known.has(id)).length,
    };
  });

  const coverage = coverageFor(known, taught);
  return {
    prefix,
    percent: coverage
      ? floorPercent(coverage.known, coverage.total)
      : floorPercent(knownAlongPath(WORDS.path.coverage, PATH_CARD_IDS, known, PATH_WORD_WEIGHTS), WORDS.totals.words),
    followable: coverage ? coverage.followableCount : knownAlongPath(WORDS.path.followable, PATH_CARD_IDS, known, PATH_AYAH_WEIGHTS),
    stages,
    due,
    ready: (seeded?.n ?? 0) > 0,
    coverage,
    known,
    introduced,
  };
}

/* Share of the words of the given (memorized) surahs known, or null. */
export function memorizedCoverage(progress: WordsProgress, surahNumbers: readonly number[]): number | null {
  if (progress.coverage) {
    let known = 0;
    let total = 0;
    for (const n of surahNumbers) {
      const c = surahCounts(progress.coverage, n);
      known += c.known;
      total += c.total;
    }
    return total === 0 ? null : known / total;
  }
  const set = new Set(surahNumbers);
  return surahsCoverage(
    WORDS.surahs.filter((s) => set.has(s.surah)),
    progress.prefix,
  );
}

/* ------------------------------------------------------------ the session */

export type WordQuestion = {
  cardId: number;
  lemma: WordsLemma;
  english: string;
  isNew: boolean;
  options: { cardId: number; english: string }[];
};

export type WordsSession = {
  /* Stages whose first words this session introduces: their intro (and the
     parsing skills it teaches) comes before anything else. */
  intros: WordsStage[];
  newCards: WordsLemma[];
  questions: WordQuestion[];
  reviews: number;
  /* Practice: words already met, asked again for the learner's own sake.
     Not graded into the schedule, so practising early never pushes a word's
     next review further out than it has earned. */
  practice: boolean;
};

/* When each words card was first and last answered: what counts as met today, and what was only ever tested. */
function firstSeen(db: Db, profileId: number): { cardId: number; first: number; last: number }[] {
  return db
    .select({
      cardId: reviews.cardId,
      first: sql<number>`min(${reviews.reviewedAt})`.mapWith(Number),
      last: sql<number>`max(${reviews.reviewedAt})`.mapWith(Number),
    })
    .from(reviews)
    .innerJoin(cards, eq(cards.id, reviews.cardId))
    .innerJoin(lessons, eq(lessons.id, cards.lessonId))
    .where(
      and(
        eq(reviews.profileId, profileId),
        eq(reviews.direction, "recognition"),
        isNull(reviews.retractedAt),
        wordsDeck(),
      ),
    )
    .groupBy(reviews.cardId)
    .all();
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function startOfDay(now: Date): Date {
  const d = new Date(now.getTime());
  d.setHours(0, 0, 0, 0);
  return d;
}

/* Makes a word's question: its meaning among three wrong ones, drawn from every word of the track. */
function questionMaker(learned: ReadonlySet<number>, random: () => number) {
  const pool: MeaningOption[] = WORDS.lemmas
    .filter((l) => canShowGloss(l.gloss))
    .map((l) => ({ cardId: l.cardId, english: l.gloss!.text, stage: l.stage, group: l.group, learned: learned.has(l.cardId) }));
  return (cardId: number, isNew: boolean): WordQuestion | null => {
    const lemma = lemmaForCard(cardId);
    if (!lemma || !canShowGloss(lemma.gloss)) return null;
    const item = pool.find((p) => p.cardId === cardId)!;
    const wrong = pickMeaningDistractors(item, pool, 3, random);
    const options = shuffle(
      [{ cardId, english: lemma.gloss.text }, ...wrong.map((w) => ({ cardId: w.cardId, english: w.english }))],
      random,
    );
    return { cardId, lemma, english: lemma.gloss.text, isNew, options };
  };
}

/* ------------------------------------------------------------ testing out */

/*
  Testing out of a stage (a user, 28 Dec: "a way to advance quicker"; the
  owner: repetition stays, but someone further on must be able to move
  through). Every word of the stage not known yet is asked both ways, the
  meaning and then the Arabic, with no lesson first. Right both times is the
  two correct answers that "known" already means (KNOWN_REPS), logged as the
  two real answers they were, so sync rebuilds the same thing. Anything else
  writes nothing at all: the word stays new, and is taught from its card.
*/
export const TEST_ROUND = 20;

/* The stage's words still to be known, in rounds of at most TEST_ROUND. */
export function testRounds(db: Db, profileId: number, stage: number, random: () => number = Math.random): WordQuestion[][] {
  const st = stageFor(stage);
  if (!st) return [];
  const { known } = wordsKnowledge(db, profileId);
  const there = new Set(
    db
      .select({ id: cards.id })
      .from(cards)
      .innerJoin(lessons, eq(lessons.id, cards.lessonId))
      .where(and(wordsDeck(), notSuspended(profileId)))
      .all()
      .map((r) => r.id),
  );
  const ask = questionMaker(known, random);
  const qs = PATH_CARD_IDS.slice(st.firstPosition - 1, st.lastPosition)
    .filter((id) => there.has(id) && !known.has(id))
    .map((id) => ask(id, true))
    .filter((q): q is WordQuestion => q !== null);
  const rounds = Math.ceil(qs.length / TEST_ROUND);
  /* Even rounds: 23 words are 12 and 11, not 20 and 3. */
  return Array.from({ length: rounds }, (_, i) => qs.slice(Math.ceil((i * qs.length) / rounds), Math.ceil(((i + 1) * qs.length) / rounds)));
}

export type TestAnswer = { at: Date; ms: number };

/* A word right both ways: its two answers, as they were given. Slow is still right here, so it is never "hard", which would not count. */
export function passWord(db: Db, profileId: number, deviceId: string, cardId: number, answers: readonly [TestAnswer, TestAnswer]): void {
  for (const a of answers)
    submitGrade(
      db,
      profileId,
      deviceId,
      { cardId, direction: "recognition", grade: gradeWordChoice(true, a.ms) === "easy" ? "easy" : "good", msToAnswer: a.ms },
      { now: a.at },
    );
}

/* The next stage with words not yet known, after this one and then from the start; null when there is none but this. */
export function nextStageToTest(stages: readonly WordsStageView[], stage: number): WordsStageView | null {
  const open = stages.filter((s) => s.stage !== stage && s.learned < s.items);
  return open.find((s) => s.stage > stage) ?? open[0] ?? null;
}

/*
  One session (spec 7.1): reviews first, then up to NEW_PER_DAY new words from
  the first stage that still has words to teach, picked so no two of one
  interference group arrive together. New words pause when reviews pile up.

  From a surah (spec 9, "Learn from a surah"): no reviews, and up to
  NEW_PER_DAY new words drawn from that surah's words of the track, most
  frequent first, from whatever stage they sit in. The same interference rule
  applies. A stage first met this way still brings its intro, so its parsing
  skills are taught before its words.
*/
export function buildWordsSession(
  db: Db,
  profileId: number,
  opts: {
    now?: Date;
    random?: () => number;
    /* "Learn more": this many new words now, past the day's usual five. */
    extraNew?: number;
    /* "Practice": words already met, whether due or not. */
    practice?: boolean;
    /* "Learn from a surah": new words from this surah only. */
    surah?: number;
    /* New words from this stage, not the first unfinished one (after its test). */
    stage?: number;
  } = {},
): WordsSession {
  const now = opts.now ?? new Date();
  const random = opts.random ?? Math.random;

  const fromSurah = opts.surah !== undefined && !opts.practice;
  const seen = firstSeen(db, profileId);
  const knownNow = wordsKnowledge(db, profileId).known;
  const tested = new Set(seen.filter((r) => knownNow.has(r.cardId) && r.last - r.first < ONE_SITTING_MS).map((r) => r.cardId));
  const allDue = fromSurah
    ? []
    : db
        .select({ cardId: cards.id, english: cards.english })
        .from(cardStates)
        .innerJoin(cards, eq(cards.id, cardStates.cardId))
        .innerJoin(lessons, eq(lessons.id, cards.lessonId))
        .where(
          and(
            eq(cardStates.profileId, profileId),
            eq(cardStates.direction, "recognition"),
            lte(cardStates.dueAt, now),
            wordsDeck(),
            notSuspended(profileId),
          ),
        )
        .orderBy(asc(cardStates.dueAt))
        .all();
  const ordinary = allDue.filter((r) => !tested.has(r.cardId)).slice(0, MAX_REVIEWS);
  const dueRows = [...ordinary, ...allDue.filter((r) => tested.has(r.cardId)).slice(0, Math.min(TESTED_PER_SESSION, MAX_REVIEWS - ordinary.length))];

  const today = startOfDay(now).getTime();
  /* A word tested out of today (testWords) was not taught today: it uses up none of the day's new words. */
  const metToday = seen.filter((r) => r.first >= today && !knownNow.has(r.cardId));
  /* Groups of words first met today, so the picker does not pair a
     near-synonym with one learnt this morning. */
  const groupsToday = new Set(metToday.map((r) => lemmaForCard(r.cardId)?.group).filter((g): g is string => !!g));
  const room =
    opts.practice
      ? 0
      : fromSurah
        ? (opts.extraNew ?? NEW_PER_DAY)
        : opts.extraNew
        ? opts.extraNew
        : ordinary.length >= PAUSE_NEW_AT_DUE
          ? 0
          : Math.max(0, NEW_PER_DAY - metToday.length);

  const fresh = db
    .select({ cardId: cards.id, english: cards.english })
    .from(cards)
    .innerJoin(lessons, eq(lessons.id, cards.lessonId))
    .leftJoin(
      cardStates,
      and(
        eq(cardStates.cardId, cards.id),
        eq(cardStates.direction, "recognition"),
        eq(cardStates.profileId, profileId),
      ),
    )
    .where(and(wordsDeck(), isNull(cardStates.cardId), notSuspended(profileId)))
    .all()
    .filter((r) => canShowGloss(lemmaForCard(r.cardId)?.gloss ?? null))
    /* Path order, which is the content's pos, not the card id. */
    .sort((a, b) => lemmaForCard(a.cardId)!.pos - lemmaForCard(b.cardId)!.pos);

  /* Only the first stage that still has words to teach, or, from a surah,
     that surah's words in order of frequency. */
  const firstStage = opts.stage ?? (fresh.length ? lemmaForCard(fresh[0].cardId)!.stage : null);
  const freshIds = new Set(fresh.map((r) => r.cardId));
  const candidates = (
    fromSurah
      ? surahCards(opts.surah!).filter((id) => freshIds.has(id))
      : fresh.filter((r) => lemmaForCard(r.cardId)!.stage === firstStage).map((r) => r.cardId)
  ).map((cardId) => ({ cardId, group: lemmaForCard(cardId)!.group }));
  const picked = room > 0 ? pickNewCards(candidates, room, groupsToday) : [];

  /* A stage is introduced by the session that brings its first word. */
  const states = recognitionStates(db, profileId);
  const introducedStages = new Set(states.map((s) => lemmaForCard(s.cardId)?.stage));
  const newCards = picked.map((id) => lemmaForCard(id)!).filter(Boolean);
  const intros = [...new Set(newCards.map((l) => l.stage))]
    .filter((s) => !introducedStages.has(s))
    .map((s) => stageFor(s)!)
    .filter(Boolean);

  const toQuestion = questionMaker(new Set(states.filter((s) => s.repetitions >= KNOWN_REPS).map((s) => s.cardId)), random);

  if (opts.practice) {
    const met = shuffle(states.map((st) => st.cardId), random).slice(0, PRACTICE_SIZE);
    const qs = met.map((id) => toQuestion(id, false)).filter((q): q is WordQuestion => q !== null);
    return { intros: [], newCards: [], questions: qs, reviews: 0, practice: true };
  }

  const questions = [
    ...shuffle(dueRows.map((r) => toQuestion(r.cardId, false)), random),
    ...shuffle(picked.map((id) => toQuestion(id, true)), random),
  ].filter((q): q is WordQuestion => q !== null);

  return { intros, newCards, questions, reviews: dueRows.length, practice: false };
}
