import AsyncStorage from "@react-native-async-storage/async-storage";

import { MAIN_TABS } from "@/lib/fullScreen";
import { pageOf } from "@/quran/pages";
import { SURAHS } from "@/quran/tanzil";

/*
  Where someone was in Durus, so a restart opens there again (owner, 28 Dec,
  from a friend: leaving the app and coming back "resets fully to the
  homepage"). It happens when iOS closes Durus in the background to free
  memory, and when an update restarts it.

  Only for an hour after leaving; later, Durus opens on Home as always, unless
  "Open where I left off" is on in Settings (28 Dec, the same friend). Pages
  to read are gone back to. A drill, a test, reciting or a settings page is
  not: those start over, so the tab they were opened from is shown instead.
*/
const STORE = "durus:place";
export const KEEP_MS = 60 * 60_000;

export type Place = { tab: string; page: string | null; at: number };

const PAGES_KEPT = [/^\/surah\/\d{1,3}$/, /^\/mushaf$/, /^\/adhkar\/(morning|evening)$/, /^\/lessons$/, /^\/lessons\/\d{1,3}$/, /^\/bookmarks$/];

/* Whether a restart from here would open here again. */
export const comesBack = (path: string) => MAIN_TABS.includes(path) || PAGES_KEPT.some((r) => r.test(path));

/* The place after going to `path`. null: nowhere to come back to (setup, signed out). */
export function placeAt(path: string, before: Place | null, now: number): Place | null {
  if (path === "/onboarding" || path === "/welcome") return null;
  if (MAIN_TABS.includes(path)) return { tab: path, page: null, at: now };
  return { tab: before?.tab ?? "/home", page: PAGES_KEPT.some((r) => r.test(path)) ? path : null, at: now };
}

type Reading = { surah: number; ayah: number } | null;

/* What to open, one after the other, from Home. The reader goes to the ayah last read, as it was being read (`stay`); the mushaf lies over it, as it does when opened by hand. */
export function stepsTo(place: Place | null, lastRead: Reading, now: number, always = false): string[] {
  if (!place || (!always && (now - place.at > KEEP_MS || now < place.at - 60_000))) return [];
  const steps = place.tab === "/home" ? [] : [place.tab];
  const { page } = place;
  if (!page) return steps;
  if (page === "/mushaf") {
    if (!lastRead) return steps;
    const { surah, ayah } = lastRead;
    return [...steps, `/surah/${surah}?ayah=${ayah}&top=1&stay=1`, `/mushaf?page=${pageOf(SURAHS[surah - 1].start + ayah - 1)}&surah=${surah}`];
  }
  const n = Number(/^\/surah\/(\d+)$/.exec(page)?.[1] ?? 0);
  if (n) return [...steps, `/surah/${n}?${lastRead?.surah === n ? `ayah=${lastRead.ayah}&top=1&` : ""}stay=1`];
  return [...steps, page];
}

/* Taken once: forgotten as it is read, so a page that fails to open is not gone back to again and again. Never throws. */
export async function takePlace(): Promise<Place | null> {
  try {
    const raw = await AsyncStorage.getItem(STORE);
    if (!raw) return null;
    await AsyncStorage.removeItem(STORE);
    const p = JSON.parse(raw) as Partial<Place> | null;
    if (typeof p?.tab !== "string" || !MAIN_TABS.includes(p.tab) || typeof p.at !== "number") return null;
    return { tab: p.tab, page: typeof p.page === "string" && PAGES_KEPT.some((r) => r.test(p.page!)) ? p.page : null, at: p.at };
  } catch {
    return null;
  }
}

export function savePlace(p: Place | null): void {
  void (p ? AsyncStorage.setItem(STORE, JSON.stringify(p)) : AsyncStorage.removeItem(STORE)).catch(() => {});
}
