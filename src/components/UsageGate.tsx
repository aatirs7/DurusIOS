import { usePathname } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";

import { noteUseDay } from "@/lib/rating";
import { count, flushUsage, screenName, setUsageOff } from "@/lib/usage";
import { usePrefs } from "@/state/prefs";

/* Counts screens opened and sends a finished day (src/lib/usage.ts); nothing while turned off in Settings. */
export function UsageGate() {
  const path = usePathname();
  const ready = usePrefs((st) => st._hydrated);
  const off = usePrefs((st) => st.usageOff) === true;

  /* Days of use, for when to ask for a rating (src/lib/rating.ts); kept on the phone only. */
  useEffect(() => {
    void noteUseDay();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void noteUseDay();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!ready) return;
    setUsageOff(off);
    if (off) return;
    void flushUsage();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void flushUsage();
    });
    return () => sub.remove();
  }, [ready, off]);

  useEffect(() => {
    if (ready && !off && path) count(screenName(path));
  }, [path, ready, off]);

  return null;
}
