import { sql } from "drizzle-orm";

import bundled from "../../assets/content/lessons.json";
import type { Db } from "./client";
import { cards, lessons, meta, syncState, type Deck } from "./schema";

/*
  The shape of the bundled asset. Loose on purpose: a JSON import widens every
  string literal to `string`, and a test passes a small object of its own.
*/
export type BundledContent = {
  version: number;
  lessons: readonly {
    id: number;
    number: number;
    titleAr: string;
    titleEn: string;
    grammarNote: string | null;
    deck: string;
  }[];
  cards: readonly {
    id: number;
    lessonId: number;
    type: string;
    arabic: string;
    english: string;
    transliteration: string | null;
    gender: string | null;
    plural: string | null;
    note: string | null;
  }[];
};

const CONTENT_VERSION_KEY = "contentVersion";

/* Several hundred individual synchronous statements on the JS thread, inside
   the boot gate, is measurable on an SE. Batching is what keeps first launch
   from visibly pausing. */
const CHUNK = 100;

function chunked<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export type SeedResult = {
  ran: boolean;
  lessons: number;
  cards: number;
  /* Bundled cards left out because another row already holds their place. */
  skipped: number;
};

/* One (lessonId, arabic) pair as a map key. */
const pairKey = (lessonId: number, arabic: string) => `${lessonId}\u0000${arabic}`;

/*
  Seeds the bundled content into SQLite.

  Runs in the boot gate after migrations have succeeded and foreign keys are
  back on, in ONE synchronous transaction. The callback must stay synchronous:
  the expo-sqlite driver is sync mode, and an async callback returns a promise
  the wrapper commits before it resolves.

  Idempotent: the meta guard skips it entirely once the shipped content version
  has been applied, and both lessons and cards are upserted on their ids, so a
  re-seed after a content update adds what is new and corrects what changed.

  Lesson rows are upserted on their primary key so a corrected title or grammar
  note rides an app update, but unlockedAt is never touched: it is a per user
  fact and the app never unlocks a lesson on its own.

  Cards are updated in place by id, the way seedWords does it, so a corrected
  word reaches a phone that already has the card and the card keeps its
  history (card_states and reviews hang off the id). Nothing is ever deleted.

  uniqueIndex(lessonId, arabic) is the one thing an upsert on id can still trip
  over: a card pasted in by hand (data/paste.ts mints its own ids) or an older
  row can already hold the same pair under another id. So each bundled card is
  checked against what the table holds, and one whose pair belongs to another
  id is left out instead of failing the whole seed. The check runs against one
  read of the table kept current in memory, not a query per card.

  Creates NO card_states rows, on purpose. A card with no state is what the
  queue treats as new, so seeded words flow in at newPerDay rather than all
  landing due on day one.

  `content` is an argument so a test can seed an old bundle and then a new
  one. The app always passes nothing and gets the bundled asset.
*/
export function seedContent(db: Db, content: BundledContent = bundled): SeedResult {
  const current = db
    .select({ value: meta.value })
    .from(meta)
    .where(sql`${meta.key} = ${CONTENT_VERSION_KEY}`)
    .get();

  if (current && Number(current.value) >= content.version) {
    return { ran: false, lessons: 0, cards: 0, skipped: 0 };
  }

  let skipped = 0;

  db.transaction((tx) => {
    for (const l of content.lessons) {
      tx.insert(lessons)
        .values({
          id: l.id,
          number: l.number,
          titleAr: l.titleAr,
          titleEn: l.titleEn,
          grammarNote: l.grammarNote,
          /*
            Never allowed to fall back to the column default. That default is
            "book", so a stage lesson seeded without it becomes a book lesson
            and appears in the lessons list.

            Cast because a JSON import widens every string literal to `string`.
            The generator writes the column verbatim out of Postgres, where it
            is an enum, so the value is one of the two by construction.
          */
          deck: l.deck as Deck,
        })
        .onConflictDoUpdate({
          target: lessons.id,
          set: {
            number: l.number,
            titleAr: l.titleAr,
            titleEn: l.titleEn,
            grammarNote: l.grammarNote,
            deck: l.deck as Deck,
          },
        })
        .run();
    }

    /*
      Who holds which (lessonId, arabic) pair now, and which pair each id
      holds. Kept current as rows are accepted, so it always matches what the
      table will look like when the statement for that row runs.
    */
    const owner = new Map<string, number>();
    const held = new Map<number, string>();
    for (const row of tx
      .select({ id: cards.id, lessonId: cards.lessonId, arabic: cards.arabic })
      .from(cards)
      .all()) {
      const key = pairKey(row.lessonId, row.arabic);
      owner.set(key, row.id);
      held.set(row.id, key);
    }

    /* The ids this phone had before this bundle. */
    const had = new Set(held.keys());

    type BundledCard = BundledContent["cards"][number];
    const accepted: BundledCard[] = [];
    const take = (c: BundledCard): boolean => {
      const key = pairKey(c.lessonId, c.arabic);
      const other = owner.get(key);
      if (other !== undefined && other !== c.id) return false;
      const before = held.get(c.id);
      if (before !== undefined && before !== key) owner.delete(before);
      owner.set(key, c.id);
      held.set(c.id, key);
      accepted.push(c);
      return true;
    };

    /* A second look at what was blocked: the row in its way may itself have
       moved since (one correction freeing the place another needs). */
    const blocked = content.cards.filter((c) => !take(c));
    skipped = blocked.filter((c) => !take(c)).length;

    /* Rows go in the order they were accepted, because each was accepted
       against the table as the rows before it leave it. cards.id, not this
       order, is what makes buildQueue hand out new words in book order. */
    for (const batch of chunked(accepted, CHUNK)) {
      tx.insert(cards)
        .values(
          batch.map((c) => ({
            id: c.id,
            lessonId: c.lessonId,
            type: c.type as "vocab" | "phrase",
            arabic: c.arabic,
            english: c.english,
            transliteration: c.transliteration,
            gender: c.gender as "m" | "f" | null,
            plural: c.plural,
            note: c.note,
            createdAt: new Date(),
          })),
        )
        .onConflictDoUpdate({
          target: cards.id,
          set: {
            lessonId: sql`excluded.lesson_id`,
            type: sql`excluded.type`,
            arabic: sql`excluded.arabic`,
            english: sql`excluded.english`,
            transliteration: sql`excluded.transliteration`,
            gender: sql`excluded.gender`,
            plural: sql`excluded.plural`,
            note: sql`excluded.note`,
          },
        })
        .run();
    }

    /*
      New cards mean this phone may have skipped pulled reviews for them (see
      applyResponse in sync/engine.ts: a row for a card the phone lacks is
      passed over, and the cursor moves on). Clearing the cursor makes the next
      sync pull from the start, which is safe to apply twice, so that history
      arrives now that the cards are here.
    */
    if (accepted.some((c) => !had.has(c.id))) {
      tx.update(syncState).set({ cursor: null }).run();
    }

    tx.insert(meta)
      .values({ key: CONTENT_VERSION_KEY, value: String(content.version) })
      .onConflictDoUpdate({
        target: meta.key,
        set: { value: String(content.version) },
      })
      .run();
  });

  return {
    ran: true,
    lessons: content.lessons.length,
    cards: content.cards.length - skipped,
    skipped,
  };
}
