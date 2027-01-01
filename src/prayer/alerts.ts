import { usePrayer } from "@/state/prayer";

import { asrFor, dayAt, methodFor, PRAYER_NAMES, type AsrRule, type Method, type Place } from "./times";

/*
  Prayer alerts (owner, 28 Dec, for the January build): a notification at
  each prayer's time, with the opening of the adhan, the phone's own sound, or
  none. Off until turned on in Settings, Prayer times. Worked out here, laid
  down by src/lib/notifications.ts.
*/
export type AlertSound = "adhan" | "phone" | "none";
export type PrayerAlert = { at: number; prayer: number; sound: AlertSound };

/*
  iOS keeps 64 waiting notifications for an app. The reminders take up to 14,
  so these take at most 45: nine days of all five. They are laid down again
  on each opening and by the background refresh.
*/
export const MOST_ALERTS = 45;

export const ALL_FIVE = [0, 1, 2, 3, 4];

export function planAlerts(place: Place, method: Method, asr: AsrRule, prayers: readonly number[], sound: AlertSound, now: number, most = MOST_ALERTS): PrayerAlert[] {
  const out: PrayerAlert[] = [];
  const wanted = ALL_FIVE.filter((p) => prayers.includes(p));
  if (wanted.length === 0) return out;
  const d = new Date(now);
  /* From yesterday: late in summer Isha can fall after midnight. */
  for (let k = -1; out.length < most && k < 60; k++) {
    const { times } = dayAt(place, method, asr, new Date(d.getFullYear(), d.getMonth(), d.getDate() + k, 12));
    for (const prayer of wanted) if (Number.isFinite(times[prayer]) && times[prayer] > now) out.push({ at: times[prayer], prayer, sound });
  }
  return out.sort((a, b) => a.at - b.at).slice(0, most);
}

/* What should be waiting now, from the settings. */
export function alertsNow(now = Date.now()): PrayerAlert[] {
  const st = usePrayer.getState();
  if (!st.place || !st.alerts) return [];
  return planAlerts(st.place, st.method ?? methodFor(st.place.country), st.asr ?? asrFor(st.place.country), st.alertPrayers ?? ALL_FIVE, st.alertSound ?? "adhan", now);
}

export const alertWords = (prayer: number) => ({ title: PRAYER_NAMES[prayer], body: `It is time for ${PRAYER_NAMES[prayer]}.` });
