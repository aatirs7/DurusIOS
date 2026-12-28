import { DEFAULT_TRACKED } from "@/engine/barakah";
import { removeAllRecitations } from "@/quran/offlineAudio";

import { useAyahQuiz } from "./ayahQuiz";
import { useBarakah } from "./barakah";
import { usePrayer } from "./prayer";
import { usePrefs } from "./prefs";
import { useQuranStatus } from "./quranStatus";
import { useRevision } from "./revision";
import { useTimeSpent } from "./timeSpent";
import { useWrapped } from "@/wrapped/store";

import { flushCopies } from "./safeStorage";

/*
  Empties the device-only stores (Barakah, hifz marks, prefs) when the account
  is deleted. Sign out keeps them, the same way it keeps the local database.
*/
export function clearDeviceStores() {
  useBarakah.setState({ events: [], tracked: DEFAULT_TRACKED, since: null });
  useQuranStatus.setState({ events: [], passed: [], passedAt: {}, toConfirm: [] });
  useRevision.setState({ log: {} });
  useAyahQuiz.setState({ history: {} });
  useTimeSpent.setState({ days: {}, since: null });
  useWrapped.setState({ flower: null, wishes: [] });
  /* Downloaded recitation goes with the account, and the choice to keep it. */
  removeAllRecitations();
  /* The saved place goes too; the widgets then ask for one again. */
  usePrayer.setState({ place: null, method: null, asr: null, live: false });
  usePrefs.setState({ name: "", offlineAudio: null, adhkarReminder: false, lastRead: null, surahPos: {}, pins: {}, bookmarks: [], bookmarkCollections: [], bookmarkCollectionsGone: {}, readLog: {}, recentSearches: [] });
  /* The second copies follow at once, so nothing deleted can come back. */
  flushCopies();
}
