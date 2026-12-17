import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import type { StateStorage } from "zustand/middleware";

/*
  The storage under every saved store (session, prefs, marks and the rest),
  with three guards (17 Dec: a friend's app froze, then opened as if it had
  just been installed).

  What could happen before: one failed read at launch left the app on its
  splash with default values, and the next save wrote those defaults over the
  real data.

  1. Nothing is written to a key until that key has been read. A save made
     before then is skipped; the store saves itself again once it has loaded
     (markHydrated).
  2. A read that fails, or never answers, is tried again until it works. It is
     never taken for "nothing saved".
  3. A second copy of each store is kept as a file outside AsyncStorage,
     written when the app goes to the background. It is used only when the
     main one is missing, unreadable, or was written by an older version of
     the app. Deleting the app deletes it. A deliberate reset changes it too
     (flushCopies, called by clearDeviceStores).
*/

const ANSWER_MS = 4000;
const STUCK_MS = 8000;
const waits = [100, 300, 1000, 2000];

const open = new Set<string>();
const latest = new Map<string, string>();
const dirty = new Set<string>();

/* Keys still unread after a while, so launch can say so instead of looking frozen. */
const stuck = new Set<string>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());
export function useStorageStuck(): boolean {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => stuck.size > 0,
  );
}

type Saved = { state: Record<string, unknown>; version?: number };
function parse(raw: string | null): Saved | null {
  if (raw === null) return null;
  try {
    const v = JSON.parse(raw) as Saved;
    return v && typeof v === "object" && v.state && typeof v.state === "object" ? v : null;
  } catch {
    return null;
  }
}

/* The copy's file. Never throws: without the file module the app runs on AsyncStorage alone. */
function copyFile(key: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Directory, File, Paths } = require("expo-file-system") as typeof import("expo-file-system");
  const d = new Directory(Paths.document, "durus-safe");
  if (!d.exists) d.create({ idempotent: true, intermediates: true });
  return new File(d, `${key.replace(/[^a-z0-9-]/gi, "_")}.json`);
}
function readCopy(key: string): string | null {
  try {
    const f = copyFile(key);
    return f.exists ? f.textSync() : null;
  } catch {
    return null;
  }
}

export function flushCopies(): void {
  for (const key of dirty) {
    const value = latest.get(key);
    if (value === undefined) continue;
    try {
      copyFile(key).write(value);
      dirty.delete(key);
    } catch {
      /* Tried again next time. */
    }
  }
}
AppState?.addEventListener?.("change", (s) => {
  if (s !== "active") flushCopies();
});

function keep(key: string, value: string) {
  if (latest.get(key) === value) return;
  latest.set(key, value);
  dirty.add(key);
}

/* Lists that only grow, joined when an older version of the app saved over a newer copy. */
function joinLists(older: Saved, copy: Saved): Saved {
  const state = { ...copy.state };
  for (const k of ["events", "passed"]) {
    const a = copy.state[k];
    const b = older.state[k];
    if (!Array.isArray(a) || !Array.isArray(b)) continue;
    const seen = new Set(a.map((x) => JSON.stringify(x)));
    state[k] = [...a, ...b.filter((x) => !seen.has(JSON.stringify(x)))];
  }
  return { ...copy, state };
}

/* Which to open with: the main value unless it is missing, unreadable, or from an older version than the copy. */
export function choose(main: string | null, copy: string | null): string | null {
  const m = parse(main);
  const c = parse(copy);
  if (!c) return m ? main : null;
  if (!m) return copy;
  if ((m.version ?? 0) < (c.version ?? 0)) return JSON.stringify(joinLists(m, c));
  return main;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function readSurely(key: string): Promise<string | null> {
  const slow = setTimeout(() => {
    stuck.add(key);
    tell();
  }, STUCK_MS);
  try {
    for (let n = 0; ; n++) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          AsyncStorage.getItem(key),
          new Promise<never>((_, no) => {
            timer = setTimeout(() => no(new Error("storage did not answer")), ANSWER_MS);
          }),
        ]);
      } catch (e) {
        if (n === 0) console.warn(`[durus] could not read ${key}, trying again`, e);
        await wait(waits[Math.min(n, waits.length - 1)]);
      } finally {
        clearTimeout(timer);
      }
    }
  } finally {
    clearTimeout(slow);
    if (stuck.delete(key)) tell();
  }
}

export const safeStorage: StateStorage = {
  getItem: async (key) => {
    const main = await readSurely(key);
    const value = choose(main, readCopy(key));
    if (value !== null) keep(key, value);
    open.add(key);
    return value;
  },
  setItem: async (key, value) => {
    if (!open.has(key)) return;
    keep(key, value);
    await AsyncStorage.setItem(key, value);
  },
  removeItem: async (key) => {
    latest.delete(key);
    dirty.delete(key);
    try {
      const f = copyFile(key);
      if (f.exists) f.delete();
    } catch {
      /* No copy to delete. */
    }
    await AsyncStorage.removeItem(key);
  },
};
