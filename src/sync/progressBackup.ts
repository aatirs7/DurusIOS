import { requireOptionalNativeModule } from "expo";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";

import { cleanProgress, compactEvents, isEmptyProgress, mergeProgress, type Progress } from "@/quran/progressMerge";
import { usePrefs } from "@/state/prefs";
import { startMonths, useQuranStatus } from "@/state/quranStatus";

/*
  Progress backup (owner, 16 Dec): memorized and understood marks, passed
  tests and bookmarks, kept on the Durus server as well as the phone, so
  deleting the app or changing phones does not lose them.

  Two ways to be recognised, both sent when there are both:
  - the phone's backup key, a 256 bit random secret in the keychain. It
    survives deleting the app on the same phone, with no account. (Not
    synced through iCloud: the keychain library cannot mark it so.)
  - the signed-in account, which is what carries progress to a new phone.

  Each backup sends the phone's copy and gets back the merged one, which is
  merged into the phone again (src/quran/progressMerge.ts): nothing is ever
  cleared by a merge, so an empty phone never wipes a backup and a pull never
  clears a mark.
*/

const API = process.env.EXPO_PUBLIC_DURUS_API ?? "";
const APP_KEY = process.env.EXPO_PUBLIC_DURUS_KEY ?? "";
const KEY_NAME = "durus.progress-backup-key";

let keyCache: string | null = null;
async function backupKey(): Promise<string | null> {
  if (keyCache) return keyCache;
  try {
    const have = await SecureStore.getItemAsync(KEY_NAME);
    if (have && /^[0-9a-f]{64}$/.test(have)) return (keyCache = have);
    /* expo-crypto is linked through expo-auth-session in every build; checked before use all the same. */
    if (!requireOptionalNativeModule("ExpoCrypto")) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Crypto = require("expo-crypto") as typeof import("expo-crypto");
    const bytes = await Crypto.getRandomBytesAsync(32);
    const key = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    await SecureStore.setItemAsync(KEY_NAME, key, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
    return (keyCache = key);
  } catch {
    return null;
  }
}

function local(): Progress {
  const q = useQuranStatus.getState();
  const p = usePrefs.getState();
  const collections = p.bookmarkCollections ?? [];
  const gone = p.bookmarkCollectionsGone ?? {};
  return {
    events: q.events,
    passed: q.passed,
    passedAt: q.passedAt ?? {},
    bookmarks: p.bookmarks,
    bookmarkAt: p.bookmarkAt ?? {},
    /* Sent only when there are any; a server from before collections ignores them. */
    ...(collections.length > 0 ? { collections } : {}),
    ...(Object.keys(gone).length > 0 ? { collectionsGone: gone } : {}),
  };
}

/* Merge what came back into the phone, changing only what differs. */
export function applyRemote(remote: Progress): void {
  const now = local();
  const merged = mergeProgress(now, remote);
  const events = compactEvents(merged.events);
  if (JSON.stringify(events) !== JSON.stringify(now.events) || merged.passed.length !== now.passed.length || JSON.stringify(merged.passedAt ?? {}) !== JSON.stringify(now.passedAt ?? {})) {
    useQuranStatus.setState({ events, passed: merged.passed, passedAt: merged.passedAt ?? {} });
    startMonths();
  }
  if (JSON.stringify(merged.bookmarks) !== JSON.stringify(now.bookmarks) || JSON.stringify(merged.bookmarkAt) !== JSON.stringify(now.bookmarkAt ?? {})) {
    usePrefs.setState({ bookmarks: merged.bookmarks, bookmarkAt: merged.bookmarkAt ?? {} });
  }
  /* Collections: a copy that has none (an older server drops them) changes nothing here, so the phone's stay. */
  if (JSON.stringify(merged.collections ?? []) !== JSON.stringify(now.collections ?? []) || JSON.stringify(merged.collectionsGone ?? {}) !== JSON.stringify(now.collectionsGone ?? {})) {
    usePrefs.setState({ bookmarkCollections: merged.collections ?? [], bookmarkCollectionsGone: merged.collectionsGone ?? {} });
  }
}

/* When the last backup went through, for Settings. */
let lastAt: number | null = null;
const listeners = new Set<() => void>();
export function useLastBackup(): number | null {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => lastAt,
  );
}

let running: Promise<boolean> | null = null;

/* One backup round trip. Safe to call often: calls while one runs join it. */
export function backupProgress(getToken?: () => Promise<string | null>): Promise<boolean> {
  running ??= (async () => {
    try {
      if (!API || !useQuranStatus.getState()._hydrated || !usePrefs.getState()._hydrated) return false;
      const [key, token] = await Promise.all([backupKey(), getToken ? getToken().catch(() => null) : Promise.resolve(null)]);
      if (!key && !token) return false;
      const res = await fetch(`${API.replace(/\/$/, "")}/api/v1/progress`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(APP_KEY ? { "x-durus-key": APP_KEY } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ key, progress: local() }),
      });
      if (!res.ok) return false;
      const j = (await res.json()) as { progress?: unknown };
      const remote = cleanProgress(j.progress);
      if (!isEmptyProgress(remote)) applyRemote(remote);
      lastAt = Date.now();
      listeners.forEach((f) => f());
      return true;
    } catch {
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}

/* Delete the backup on the server (Settings). The marks on this phone stay. */
export async function deleteBackup(getToken?: () => Promise<string | null>): Promise<boolean> {
  try {
    const [key, token] = await Promise.all([backupKey(), getToken ? getToken().catch(() => null) : Promise.resolve(null)]);
    /* Signed in but no token: the account's copy would stay, so this is not a success. */
    if (getToken && !token) return false;
    const res = await fetch(`${API.replace(/\/$/, "")}/api/v1/progress`, {
      method: "DELETE",
      headers: {
        ...(APP_KEY ? { "x-durus-key": APP_KEY } : {}),
        ...(key ? { "x-backup-key": key } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}
