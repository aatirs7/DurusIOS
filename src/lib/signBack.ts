import AsyncStorage from "@react-native-async-storage/async-storage";

import { daysApart } from "@/lib/rating";

/*
  Asking people to sign back in (owner, 28 Dec). Until 25 Dec a sign in ended
  by itself after 7 days, so some people were signed out without asking to be.

  Who: only someone who has had an account on this phone and is signed out
  now. Someone who never made one is not asked. Up to three times, two days
  apart. Before 28 Dec the phone did not note who signed out by hand, so they
  are asked too; signing out in Settings from now on ends it. A time counts
  when it is answered, not when it comes up, because an update can restart
  the app under it.
  The words are about this one time, so it stops by itself on 1 March 2027.
*/
const STORE = "durus:signBack";
const AGAIN_DAYS = 2;
const TIMES = 3;
const UNTIL = Date.UTC(2027, 2, 1);

export type SignBack = { times: number; at: number | null; done: boolean };

export function signBackDue(s: SignBack, had: boolean, now: number): boolean {
  if (!had || s.done || s.times >= TIMES || now >= UNTIL) return false;
  return s.at === null || daysApart(s.at, now) >= AGAIN_DAYS;
}

async function read(): Promise<SignBack> {
  const s = JSON.parse((await AsyncStorage.getItem(STORE)) ?? "null") as Partial<SignBack> | null;
  return { times: typeof s?.times === "number" ? s.times : 0, at: typeof s?.at === "number" ? s.at : null, done: s?.done === true };
}

/* Never throws; when unsure, it does not ask. */
export async function shouldAskSignBack(had: boolean, now = Date.now()): Promise<boolean> {
  try {
    return signBackDue(await read(), had, now);
  } catch {
    return false;
  }
}

export async function noteSignBackAnswered(now = Date.now()): Promise<void> {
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
