import { useEffect } from "react";
import { AppState } from "react-native";

import { cancelAway, scheduleAway } from "@/lib/notifications";
import { SURAHS } from "@/quran/tanzil";
import { usePrefs } from "@/state/prefs";

/* What the nudge says and opens: the place pinned or last read, else the app. */
export function awayNudge(st: { lastRead: { surah: number; ayah: number } | null; pins?: Record<number, number> }): { body: string; page: string } {
  const last = st.lastRead;
  if (last && SURAHS[last.surah - 1]) {
    const ayah = st.pins?.[last.surah] ?? last.ayah;
    return { body: `Pick up ${SURAHS[last.surah - 1].en} where you left off, at ayah ${ayah}.`, page: `/surah/${last.surah}?ayah=${ayah}` };
  }
  return { body: "A few minutes with the Quran today? Durus is ready when you are.", page: "/home" };
}

/* Lays the away nudge down as Durus leaves the screen and takes it off as it comes back (src/lib/notifications.ts). */
export function AwayReminder() {
  useEffect(() => {
    /* Started behind the scenes to refresh the widgets: still away. */
    if (AppState.currentState !== "background") void cancelAway();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void cancelAway();
      else if (state === "background") {
        const { body, page } = awayNudge(usePrefs.getState());
        void scheduleAway(body, page);
      }
    });
    return () => sub.remove();
  }, []);
  return null;
}
