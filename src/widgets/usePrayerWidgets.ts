import { useEffect } from "react";
import { AppState } from "react-native";

import { useBarakah } from "@/state/barakah";
import { usePrayer } from "@/state/prayer";

import { syncPrayerWidgets } from "./sync";

/* Keeps the prayer widgets and Live Activity current: at launch, on every return to the app, when the prayer settings change, and when a prayer is marked in Barakah (the widget's dots). */
export function usePrayerWidgets(): void {
  useEffect(() => {
    const run = () => syncPrayerWidgets();
    const unsub = usePrayer.subscribe(run);
    /* Barakah's log loading, or a mark made in the app, redraws the widget's dots. */
    const unsubMarks = useBarakah.subscribe((st, prev) => {
      if (st.events !== prev.events || st._hydrated !== prev._hydrated) run();
    });
    run();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") run();
    });
    return () => {
      unsub();
      unsubMarks();
      sub.remove();
    };
  }, []);
}
