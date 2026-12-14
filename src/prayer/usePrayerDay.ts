import { useEffect, useMemo, useState } from "react";

import { usePrayer } from "@/state/prayer";

import { asrFor, dayAt, localDayStart, methodFor, standing, type Day } from "./times";

/* Today's prayer times and where now falls among them, refreshed each half minute while shown. Null without a place. */
export function usePrayerDay(): { today: Day; current: number; next: number; nextAt: number; now: number; place: string } | null {
  const place = usePrayer((s) => s.place);
  const method = usePrayer((s) => s.method);
  const asr = usePrayer((s) => s.asr);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const dayKey = new Date(now).toDateString();
  return useMemo(() => {
    if (!place) return null;
    const m = method ?? methodFor(place.country);
    const a = asr ?? asrFor(place.country);
    const d = new Date(now);
    const today = dayAt(place, m, a, localDayStart(d));
    const tomorrow = dayAt(place, m, a, localDayStart(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12)));
    const st = standing(today, tomorrow, now);
    return { today, current: st.current, next: st.next, nextAt: st.nextAt, now, place: place.name };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `now` matters only through the minute; dayKey keeps the day fresh
  }, [place, method, asr, dayKey, Math.floor(now / 60_000)]);
}

/* "3:42 PM", in the phone's own format. */
export function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/* "in 1 h 12 min", "in 8 min", "now". */
export function until(ms: number, now: number): string {
  const min = Math.max(0, Math.round((ms - now) / 60_000));
  if (min < 1) return "now";
  const h = Math.floor(min / 60);
  return h > 0 ? `in ${h} h ${min % 60} min` : `in ${min} min`;
}
