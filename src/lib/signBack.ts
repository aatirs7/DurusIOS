import AsyncStorage from "@react-native-async-storage/async-storage";

import { daysApart } from "@/lib/rating";

/*
  Asking people to sign back in (owner, 28 Dec). Until 25 Dec a sign in ended
  by itself after 7 days, so some people were signed out without asking to be.

  Who: only someone who has had an account on this phone and is signed out
  now. Someone who never made one is not asked. An account still marked
  active was not signed out by hand on this phone: they are asked up to three
  times, two days apart. One marked inactive may have been signed out on
  purpose, so it is asked once. Signing out in Settings from now on ends it.
  The words are about this one time, so it stops by itself on 1 March 2027.
*/
const STORE = "durus:signBack";
const AGAIN_DAYS = 2;
const TIMES = 3;
const UNTIL = Date.UTC(2027, 2, 1);

export type SignBack = { times: number; at: number | null; done: boolean };
export type HadAccount = "active" | "inactive" | null;

export function signBackDue(s: SignBack, had: HadAccount, now: number): boolean {
  if (had === null || s.done || now >= UNTIL) return false;
  if (s.times >= (had === "active" ? TIMES : 1)) return false;
  return s.at === null || daysApart(s.at, now) >= AGAIN_DAYS;
}

async function read(): Promise<SignBack> {
  const s = JSON.parse((await AsyncStorage.getItem(STORE)) ?? "null") as Partial<SignBack> | null;
  return { times: typeof s?.times === "number" ? s.times : 0, at: typeof s?.at === "number" ? s.at : null, done: s?.done === true };
}

/* Never throws; when unsure, it does not ask. */
export async function shouldAskSignBack(had: HadAccount, now = Date.now()): Promise<boolean> {
  try {
    return signBackDue(await read(), had, now);
  } catch {
    return false;
  }
}

export async function noteSignBackShown(now = Date.now()): Promise<void> {
  try {
    const s = await read();
    await AsyncStorage.setItem(STORE, JSON.stringify({ ...s, times: s.times + 1, at: now }));
  } catch {
    /* Asked again next time. */
  }
}

/* Signed out by hand: that is their choice, so they are not asked back. */
export async function noteSignedOutByHand(): Promise<void> {
  await AsyncStorage.setItem(STORE, JSON.stringify({ times: 0, at: null, done: true })).catch(() => {});
}
