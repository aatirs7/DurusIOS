import { WIDGET_LOOKS, WIDGET_SKIES } from "@/theme/tokens";
import { hijriDate } from "@/lib/time";
import type { PrayerProps } from "@/widgets/layouts";

import { dayAt, localDayStart, PRAYER_NAMES, standing, type AsrRule, type Method, type Place } from "./times";

/* What the prayer widgets show at each moment, as plain data (sent to the widgets by src/widgets/sync.ts). */

const ARABIC = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];

/* Every colour choice a widget can be given (Edit Widget), by key. */
function looks(): Record<string, PrayerProps["sky"]> {
  const out: Record<string, PrayerProps["sky"]> = {};
  for (const k of Object.keys(WIDGET_LOOKS)) {
    const c = WIDGET_LOOKS[k];
    out[k] = { top: c.top, low: c.low, ink: c.ink, soft: c.soft, glow: c.glow };
  }
  return out;
}

/* Everything a widget shows at the moment `now`. */
export function momentAt(place: Place, method: Method, asr: AsrRule, now: number): PrayerProps {
  const d = new Date(now);
  const today = dayAt(place, method, asr, localDayStart(d));
  const tomorrow = dayAt(place, method, asr, localDayStart(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12)));
  const yesterday = dayAt(place, method, asr, localDayStart(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12)));
  const st = standing(today, tomorrow, now, yesterday.times[4]);
  /* After Isha the list shows tomorrow, since that is the day the next prayer belongs to. */
  const times = st.current === 4 ? tomorrow.times : today.times;
  /* The hour's sky: night before Fajr, then one per prayer. */
  const sky = WIDGET_SKIES[st.current + 1];
  /* Fajr's time ends at sunrise, not at Dhuhr (16 Dec): after sunrise nothing is due until Dhuhr. */
  const fajrOver = st.current === 0 && now >= today.sunrise;
  return {
    place: place.name,
    names: [...PRAYER_NAMES],
    arabic: ARABIC,
    times: [...times],
    current: st.current === 4 || fajrOver ? -1 : st.current,
    next: st.next,
    nextAt: st.nextAt,
    endsAt: st.current === 0 ? today.sunrise : st.nextAt,
    prevAt: st.prevAt,
    sky: { top: sky.top, low: sky.low, ink: sky.ink, soft: sky.soft, glow: sky.glow },
    looks: looks(),
    hijri: hijriDate(d) ?? "",
  };
}

/*
  Now, then every prayer time (and each midnight) over the next five days, so
  the widget stays right through a stretch away from the app. It was ten
  days (about 70 entries); iOS draws every entry ahead of time, each in a
  fresh JavaScript context, and a widget that takes too long or too much
  memory is shown as a grey placeholder (owner's screenshot, 19 Dec). Five
  days halves that work.
*/
export const TIMELINE_DAYS = 5;

export function timeline(place: Place, method: Method, asr: AsrRule, now: number): { date: Date; props: PrayerProps }[] {
  const out: { date: Date; props: PrayerProps }[] = [{ date: new Date(now), props: momentAt(place, method, asr, now) }];
  const base = new Date(now);
  for (let k = 0; k < TIMELINE_DAYS; k++) {
    const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + k, 12);
    const t = dayAt(place, method, asr, day);
    const marks = [new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 0, 0, 5).getTime(), ...t.times.map((x) => x + 1000), t.sunrise + 1000];
    for (const at of marks) if (at > now) out.push({ date: new Date(at), props: momentAt(place, method, asr, at) });
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/* Before a place is set, the widgets ask for one instead of standing blank. */
export function placeholder(now: number): PrayerProps {
  const sky = WIDGET_SKIES[0];
  return {
    place: "",
    names: [...PRAYER_NAMES],
    arabic: ARABIC,
    times: [],
    current: -1,
    next: 0,
    nextAt: 0,
    prevAt: now,
    sky: { top: sky.top, low: sky.low, ink: sky.ink, soft: sky.soft, glow: sky.glow },
    looks: looks(),
    hijri: hijriDate(new Date(now)) ?? "",
  };
}
