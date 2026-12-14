import { useEffect } from "react";
import { AppState } from "react-native";

import { usePrayer } from "@/state/prayer";

import { syncPrayerWidgets } from "./sync";

/* Keeps the prayer widgets and Live Activity current: at launch, on every return to the app, and whenever the prayer settings change. */
export function usePrayerWidgets(): void {
  useEffect(() => {
    const run = () => syncPrayerWidgets();
    const unsub = usePrayer.subscribe(run);
    run();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") run();
    });
    return () => {
      unsub();
      sub.remove();
    };
  }, []);
}
