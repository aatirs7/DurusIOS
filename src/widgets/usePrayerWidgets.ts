import { useEffect } from "react";
import { AppState } from "react-native";

import { useBarakah } from "@/state/barakah";
import { usePrayer } from "@/state/prayer";

import { useQuranStatus } from "@/state/quranStatus";

import { syncExtraWidgets, syncPrayerWidgets } from "./sync";

/* Keeps the prayer widgets and Live Activity current: at launch, on every return to the app, when the prayer settings change, and when a prayer is marked in Barakah (the widget's dots). */
export function usePrayerWidgets(): void {
  useEffect(() => {
    const run = () => {
      void syncPrayerWidgets();
      void syncExtraWidgets();
    };
    const unsub = usePrayer.subscribe(run);
    /* Barakah's log loading, or a mark made in the app, redraws the widget's dots. */
    const unsubMarks = useBarakah.subscribe((st, prev) => {
      if (st.events !== prev.events || st._hydrated !== prev._hydrated) run();
    });
    const unsubMap = useQuranStatus.subscribe((st, prev) => {
      if (st.events !== prev.events || st.passedAt !== prev.passedAt || st._hydrated !== prev._hydrated) void syncExtraWidgets();
    });
    run();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") run();
    });
    return () => {
      unsub();
      unsubMarks();
      unsubMap();
      sub.remove();
    };
  }, []);
}
