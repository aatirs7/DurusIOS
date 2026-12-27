import { useAuth } from "@clerk/clerk-expo";
import { useEffect } from "react";
import { AppState } from "react-native";

import { backupProgress } from "@/sync/progressBackup";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";

/*
  When progress is backed up (src/sync/progressBackup.ts): once both stores
  have loaded, whenever the app comes to the front, when someone signs in or
  out, and ten seconds after a mark or bookmark changes. Never shown, never
  in the way; off when the reader turns backup off in Settings.
*/
const AFTER_CHANGE_MS = 10_000;

export function ProgressBackupGate() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const statusReady = useQuranStatus((st) => st._hydrated);
  const prefsReady = usePrefs((st) => st._hydrated);
  const ready = statusReady && prefsReady;
  const off = usePrefs((st) => st.backupOff);
  const events = useQuranStatus((st) => st.events);
  const passed = useQuranStatus((st) => st.passed);
  const bookmarks = usePrefs((st) => st.bookmarks);
  const collections = usePrefs((st) => st.bookmarkCollections);
  const token = isLoaded && isSignedIn ? getToken : undefined;

  useEffect(() => {
    if (!ready || off || !isLoaded) return;
    void backupProgress(token);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void backupProgress(token);
    });
    return () => sub.remove();
  }, [ready, off, isLoaded, token]);

  useEffect(() => {
    if (!ready || off || !isLoaded) return;
    const id = setTimeout(() => void backupProgress(token), AFTER_CHANGE_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, passed, bookmarks, collections]);

  return null;
}
