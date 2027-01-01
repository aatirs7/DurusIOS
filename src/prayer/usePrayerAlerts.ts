import { useEffect } from "react";
import { AppState } from "react-native";

import { applyPrayerAlerts } from "@/lib/notifications";
import { usePrayer } from "@/state/prayer";

import { alertsNow } from "./alerts";

/* Lays the prayer alerts down. Only once the settings are read, or a slow start would take them all off. */
export async function syncPrayerAlerts(): Promise<void> {
  if (!usePrayer.getState()._hydrated) return;
  await applyPrayerAlerts(alertsNow());
}

/* Kept right at launch, on every return, and when the place or a setting changes. */
export function usePrayerAlerts(): void {
  useEffect(() => {
    const run = () => void syncPrayerAlerts();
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
