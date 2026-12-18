import Database from "better-sqlite3";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";

import { OLD_CONTENT } from "@/data/__tests__/bookFixture";
import type { Db } from "@/data/client";
import { submitGrade } from "@/data/review";
import * as schema from "@/data/schema";
import { cardHearts, cardStates, cardSuspensions, profiles, reviews, settings } from "@/data/schema";
import { seedContent } from "@/data/seed";
import { getSettingsFor, updateSettings } from "@/data/settings";

import { applyResponse } from "./engine";
import type { SyncRequest, SyncResponse, WireReview, WireSetRow } from "./wire";

/* The engine's own module opens the phone's database; this test passes its own. */
jest.mock("@/data/client", () => ({ db: {} }));
/* babel-preset-expo turns process.env.EXPO_PUBLIC_* into an import of this
   module, which ships as ESM that the node project does not transform. */
jest.mock("expo/virtual/env", () => ({ env: process.env }));

/*
  A phone on an older bundle, pulling what a phone on a newer one wrote.

  The other phone has a second book; this one has cards 1 to 6 only. Reviews,
  hearts and suspensions for cards this phone lacks all reference cards.id, so
  one of them used to fail the foreign key and roll the whole response back.
  They are skipped now, and everything else in the response still lands.
*/

function freshDb(): Db {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, "..", "..", "drizzle") });
  sqlite.pragma("foreign_keys = ON");
  return db as unknown as Db;
}

let seed = 0.419;
const rng = () => (seed = (seed * 9301 + 0.49297) % 1);

const at = new Date("2026-12-10T09:00:00Z").getTime();

const review = (clientId: string, cardId: number, seq: number): WireReview => ({
  clientId,
  deviceId: "device-b",
  cardId,
  direction: "recognition",
  grade: "good",
  msToAnswer: 2000,
  reviewedAt: at,
  practice: false,
  capped: false,
  fuzz: null,
  retractedAt: null,
  seq,
});

const setRow = (cardId: number): WireSetRow => ({ cardId, deletedAt: null, updatedAt: at, deviceId: "device-b" });

function phone() {
  const db = freshDb();
  seedContent(db, OLD_CONTENT);
  const profileId = db.insert(profiles).values({ name: "Learner" }).returning({ id: profiles.id }).get().id;
  getSettingsFor(db, profileId);
  submitGrade(db, profileId, "device-a", { cardId: 1, direction: "recognition", grade: "good", msToAnswer: 2500 }, { now: new Date(at - 86_400_000), random: rng });
  const mine = db.select().from(reviews).where(eq(reviews.profileId, profileId)).get()!;
  return { db, profileId, mine };
}

function exchange(mine: { clientId: string }, settingsDown: SyncResponse["settings"] = null) {
  const own: WireReview = { ...review(mine.clientId, 1, 7), deviceId: "device-a" };
  const sent: SyncRequest = { deviceId: "device-a", since: 0, reviews: [own], hearts: [], suspensions: [], settings: null };
  const data: SyncResponse = {
    cursor: 12,
    hasMore: false,
    accepted: { reviews: 1, hearts: 0, suspensions: 0, settings: false },
    rejected: [],
    /* Our own row echoed, one for a card we have, two for cards we do not. */
    reviews: [own, review("remote-known", 2, 8), review("remote-unknown-a", 30, 9), review("remote-unknown-b", 31, 10)],
    hearts: [setRow(1), setRow(30)],
    suspensions: [setRow(2), setRow(32)],
    settings: settingsDown,
  };
  return { sent, data };
}

describe("applying a pull that names cards this phone does not have", () => {
  it("really would fail the foreign key without the skip", () => {
    const { db, profileId } = phone();
    expect(() =>
      db.insert(cardHearts).values({ profileId, cardId: 30, updatedAt: new Date(at), deletedAt: null, deviceId: "device-b", dirty: false }).run(),
    ).toThrow(/FOREIGN KEY/i);
  });

  it("skips those rows and applies the rest", () => {
    const { db, profileId, mine } = phone();
    const { sent, data } = exchange(mine);

    let result: { skipped: number } | undefined;
    expect(() => {
      result = applyResponse(db, profileId, sent, data);
    }).not.toThrow();
    expect(result).toEqual({ skipped: 4 });

    const all = db.select().from(reviews).where(eq(reviews.profileId, profileId)).all();
    expect(all.map((r) => r.clientId).sort()).toEqual([mine.clientId, "remote-known"].sort());

    /* Our own review is acknowledged by its echo. */
    const acked = all.find((r) => r.clientId === mine.clientId)!;
    expect(acked.syncedAt).not.toBeNull();
    expect(acked.serverSeq).toBe(7);

    /* The remote review for a card we have is folded into a state. */
    expect(
      db.select().from(cardStates).where(and(eq(cardStates.profileId, profileId), eq(cardStates.cardId, 2))).get(),
    ).toBeDefined();
    /* Nothing was written, or folded, for the cards we lack. */
    expect(db.select().from(cardStates).where(eq(cardStates.profileId, profileId)).all().map((s) => s.cardId).sort()).toEqual([1, 2]);

    expect(db.select().from(cardHearts).all().map((h) => h.cardId)).toEqual([1]);
    expect(db.select().from(cardSuspensions).all().map((s) => s.cardId)).toEqual([2]);
  });

  it("is safe to apply twice", () => {
    const { db, profileId, mine } = phone();
    const { sent, data } = exchange(mine);
    applyResponse(db, profileId, sent, data);
    expect(() => applyResponse(db, profileId, sent, data)).not.toThrow();
    expect(db.select().from(reviews).where(eq(reviews.profileId, profileId)).all()).toHaveLength(2);
  });

  it("keeps device-only settings out of a pull", () => {
    const { db, profileId, mine } = phone();
    updateSettings(db, profileId, { currentBook: 2 }, new Date(at - 1000));
    const { sent, data } = exchange(mine, {
      values: { currentBook: 1, newPerDay: 20 },
      fieldUpdatedAt: { currentBook: at, newPerDay: at },
    });
    applyResponse(db, profileId, sent, data);
    const config = db.select().from(settings).where(eq(settings.profileId, profileId)).get()!;
    /* The floor stays this phone's; an ordinary setting still comes down. */
    expect(config.currentBook).toBe(2);
    expect(config.newPerDay).toBe(20);
  });
});
