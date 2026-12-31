import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";

import { dayOf } from "@/lib/usage";

/*
  The App Store rating prompt (owner, 16 Dec: ratings move an app up in
  search). Asked after a good moment, passing a memorization test, and only
  once someone has opened Durus on at least 3 different days, at most once
  every 4 months. Apple decides whether the prompt actually shows (at most 3
  times a year) and it never says whether it did.

  expo-store-review is native, so it is in builds after 20 only; on build 20
  this does nothing.
*/
const STORE = "durus:rating";
const MIN_DAYS = 3;
const GAP_MS = 120 * 86_400_000;

type State = { days: string[]; askedAt: number | null };

async function read(): Promise<State> {
  try {
    const s = JSON.parse((await AsyncStorage.getItem(STORE)) ?? "null") as State | null;
    return { days: Array.isArray(s?.days) ? s.days.slice(-10) : [], askedAt: typeof s?.askedAt === "number" ? s.askedAt : null };
  } catch {
    return { days: [], askedAt: null };
  }
}

/* A day the app was opened (launch and coming back to the front). */
export async function noteUseDay(now = Date.now()): Promise<void> {
  const s = await read();
  const d = dayOf(now);
  if (s.days.includes(d)) return;
  await AsyncStorage.setItem(STORE, JSON.stringify({ ...s, days: [...s.days, d].slice(-10) })).catch(() => {});
}

export async function shouldAsk(now = Date.now()): Promise<boolean> {
  const s = await read();
  return s.days.length >= MIN_DAYS && (s.askedAt === null || now - s.askedAt > GAP_MS);
}

/* After a pass. Never throws. */
export async function maybeAskForRating(now = Date.now()): Promise<boolean> {
  try {
    if (!requireOptionalNativeModule("ExpoStoreReview")) return false;
    if (!(await shouldAsk(now))) return false;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const StoreReview = require("expo-store-review") as typeof import("expo-store-review");
    if (!(await StoreReview.hasAction())) return false;
    const s = await read();
    await AsyncStorage.setItem(STORE, JSON.stringify({ ...s, askedAt: now })).catch(() => {});
    await StoreReview.requestReview();
    return true;
  } catch {
    return false;
  }
}

/*
  The ask for a review, in the app's own words (owner, 18 Dec: "prompt all
  users ... we don't use ads or paywalls so we really need your reviews").
  It works on build 20 too: it opens the App Store's review page by a link,
  with no native code. Everyone is asked once they have opened Durus on two
  different days, and then every other day (owner, 19 Dec: "anybody who has
  not given us an App Store review gets the full screen review thing every
  other day"). Tapping through to write one ends it for good, and so does
  "I already rated"; Apple never says whether a review was really written.
*/
export const REVIEW_URL =
  Platform.OS === "android" ? "https://play.google.com/store/apps/details?id=com.elysiumventures.durus" : "https://apps.apple.com/app/id6805107973?action=write-review";
/* A new key with the full screen ask (18 Dec, later the same day), so those who saw the small sheet are asked properly once. */
const ASK = "durus:reviewAsk2";
const ASK_MIN_DAYS = 2;
const ASK_AGAIN_DAYS = 2;

export type ReviewAsk = { times: number; at: number | null; done: boolean };

/* Calendar days from one time to another, on the phone's clock. */
export function daysApart(from: number, to: number): number {
  const a = new Date(from);
  const b = new Date(to);
  const ma = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const mb = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  return Math.round((mb - ma) / 86_400_000);
}

export function reviewAskDue(s: ReviewAsk, days: number, now: number): boolean {
  if (s.done || days < ASK_MIN_DAYS) return false;
  return s.at === null || daysApart(s.at, now) >= ASK_AGAIN_DAYS;
}

/* How many different days Durus has been opened on (the last ten are kept). */
export async function daysUsed(): Promise<number> {
  return (await read()).days.length;
}

/*
  The widgets announcement (owner, 19 Dec: "everybody gets the
  announcement", but not on the very first opening): once, on a second
  day of use or later.
*/
const FILM = "durus:widgetsFilm";
export const FILM_MIN_DAYS = 2;
export async function shouldShowWidgetsFilm(): Promise<boolean> {
  try {
    if ((await AsyncStorage.getItem(FILM)) === "seen") return false;
    return (await daysUsed()) >= FILM_MIN_DAYS;
  } catch {
    return false;
  }
}
export async function noteWidgetsFilmSeen(): Promise<void> {
  await AsyncStorage.setItem(FILM, "seen").catch(() => {});
}

/*
  The pin announcement (owner, 25 Dec), live for everyone on the same
  terms: once, on a second day of use or later.
*/
const PIN = "durus:pinIntro";
export async function shouldShowPinIntro(): Promise<boolean> {
  try {
    if ((await AsyncStorage.getItem(PIN)) === "seen") return false;
    return (await daysUsed()) >= FILM_MIN_DAYS;
  } catch {
    return false;
  }
}
export async function notePinIntroSeen(): Promise<void> {
  await AsyncStorage.setItem(PIN, "seen").catch(() => {});
}

/*
  Testing out of a stage, announced in Learn (owner, 28 Dec), on the pin's
  terms: once, on a second day of use or later.
*/
const TEST_OUT = "durus:testOutIntro";
export async function shouldShowTestOutIntro(): Promise<boolean> {
  try {
    if ((await AsyncStorage.getItem(TEST_OUT)) === "seen") return false;
    return (await daysUsed()) >= FILM_MIN_DAYS;
  } catch {
    return false;
  }
}
export async function noteTestOutIntroSeen(): Promise<void> {
  await AsyncStorage.setItem(TEST_OUT, "seen").catch(() => {});
}

/*
  What's new, with the build after 20 (owner, 28 Dec): once, for somebody who
  used Durus before it. On a first day it is let go for good: all is new then.
*/
const NEW = "durus:whatsNew";
const NEW_IN = "1.0.1";
export async function shouldShowWhatsNew(): Promise<boolean> {
  try {
    if ((await AsyncStorage.getItem(NEW)) === NEW_IN) return false;
    if ((await daysUsed()) >= FILM_MIN_DAYS) return true;
    await noteWhatsNewSeen();
    return false;
  } catch {
    return false;
  }
}
export async function noteWhatsNewSeen(): Promise<void> {
  await AsyncStorage.setItem(NEW, NEW_IN).catch(() => {});
}

async function readAsk(): Promise<ReviewAsk> {
  try {
    const s = JSON.parse((await AsyncStorage.getItem(ASK)) ?? "null") as Partial<ReviewAsk> | null;
    return { times: typeof s?.times === "number" ? s.times : 0, at: typeof s?.at === "number" ? s.at : null, done: s?.done === true };
  } catch {
    return { times: 0, at: null, done: false };
  }
}

/* Whether to ask now. Never throws. */
export async function shouldAskForReview(now = Date.now()): Promise<boolean> {
  try {
    return reviewAskDue(await readAsk(), (await read()).days.length, now);
  } catch {
    return false;
  }
}

/* The ask was shown; `wrote`: they went to write one, or say they already have. */
export async function noteReviewAsk(wrote: boolean, now = Date.now()): Promise<void> {
  const s = await readAsk();
  await AsyncStorage.setItem(ASK, JSON.stringify({ times: s.times + 1, at: now, done: s.done || wrote })).catch(() => {});
}
