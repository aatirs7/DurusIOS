import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { AlertSound } from "@/prayer/alerts";
import type { AsrRule, Method, Place } from "@/prayer/times";
import type { Designs, WidgetStyle } from "@/widgets/style";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

/*
  Prayer time settings (owner, 14 Dec): where the phone is, which method and
  Asr reckoning, and whether the next prayer shows as a Live Activity on the
  Lock Screen. Kept on the phone only.
*/
type PrayerState = Hydratable & {
  place: Place | null;
  /* null: follow the place's country (times.ts methodFor, asrFor). */
  method: Method | null;
  asr: AsrRule | null;
  live: boolean;
  /* The widgets' colours, a key of WIDGET_LOOKS (19 Dec). Absent or null: the sky of the hour. Added without a new store version. */
  widgetLook?: string | null;
  setWidgetLook: (look: string | null) => void;
  /* The widget designed in the app (src/widgets/style.ts). Absent or null: the plain widget. Added without a new store version. */
  widgetStyle?: WidgetStyle | null;
  setWidgetStyle: (style: WidgetStyle | null) => void;
  /* A design for each kind of widget (style.ts Slot). Absent: every kind wears the shared one above. No new store version. */
  widgetDesigns?: Designs | null;
  setWidgetDesigns: (designs: Designs | null) => void;
  /* Alerts at prayer times (src/prayer/alerts.ts). Absent: off, all five, the adhan. No new store version. */
  alerts?: boolean;
  setAlerts: (on: boolean) => void;
  alertSound?: AlertSound;
  setAlertSound: (s: AlertSound) => void;
  alertPrayers?: number[];
  setAlertPrayers: (p: number[]) => void;
  setPlace: (p: Place | null) => void;
  setMethod: (m: Method | null) => void;
  setAsr: (a: AsrRule | null) => void;
  setLive: (on: boolean) => void;
};

export const usePrayer = create<PrayerState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      place: null,
      method: null,
      asr: null,
      live: false,
      setPlace: (place) => set({ place }),
      setMethod: (method) => set({ method }),
      setAsr: (asr) => set({ asr }),
      setLive: (live) => set({ live }),
      setAlerts: (alerts) => set({ alerts }),
      setAlertSound: (alertSound) => set({ alertSound }),
      setAlertPrayers: (alertPrayers) => set({ alertPrayers }),
      widgetLook: null,
      setWidgetLook: (widgetLook) => set({ widgetLook }),
      widgetStyle: null,
      setWidgetStyle: (widgetStyle) => set({ widgetStyle }),
      widgetDesigns: null,
      setWidgetDesigns: (widgetDesigns) => set({ widgetDesigns }),
    }),
    {
      name: "durus:prayer",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as PrayerState,
      onRehydrateStorage: onRehydrate<PrayerState>(),
    },
  ),
);
