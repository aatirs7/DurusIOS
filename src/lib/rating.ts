import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo-modules-core";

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
