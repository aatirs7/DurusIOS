import { fold, valueOn, type BarakahEvent } from "@/engine/barakah";
import { dayAt, type AsrRule, type Method, type Place } from "@/prayer/times";
import { SURAHS } from "@/quran/tanzil";

/*
  What the phone and the Apple Watch app say to each other, as plain data.

  The watch's side is Swift (targets/watch/Store.swift) and only changes with
  an App Store build, so a field here may be added but never renamed.
*/

/* The Barakah practice the watch counts. */
export const DHIKR = "istighfar";
/* Days of prayer times sent ahead. Yesterday goes too, for the prayer before today's first. */
export const DAYS_AHEAD = 30;
/* The newest ids named back to the watch. */
const ACKS = 200;

export type Read = { surah: number; ayah: number; at: number };
/* A run of taps on the watch. It may arrive more than once, always with the same id and number. */
export type WatchCount = { id: string; day: string; n: number; at: number };
export type FromWatch = { t: "counts"; items: WatchCount[] } | ({ t: "read" } & Read);

export type Snapshot = {
  v: 1;
  read: Read | null;
  dhikr: { day: string; total: number };
  /* Counts that are in the log, so already in the total. */
  acks: string[];
  prayers: { place: string; days: { d: string; t: number[] }[] };
};

/* A message as the watch sent it, or nothing if it is not one. */
export function parse(json: string): FromWatch | null {
  try {
    const m = JSON.parse(json) as FromWatch | null;
    if (m?.t === "counts" && Array.isArray(m.items)) return m;
    if (m?.t === "read" && Number.isInteger(m.surah) && Number.isInteger(m.ayah) && Number.isFinite(m.at)) {
      const s = SURAHS[m.surah - 1];
      return s && m.ayah >= 1 && m.ayah <= s.ayahs ? m : null;
    }
  } catch {
    /* Not JSON. */
  }
  return null;
}

/*
  Counts as Barakah events. The log keeps a day's total, so each run is added
  to the total before it. The run's id is kept on its event: the count and the
  note that it was counted are saved as one thing, and a run that comes again
  is passed over.
*/
export function takeCounts(events: BarakahEvent[], items: WatchCount[], now: number): BarakahEvent[] {
  const had = new Set(events.map((e) => e.watch).filter(Boolean));
  const values = fold(events);
  const totals = new Map<string, number>();
  /* Never earlier than what is in the log, whatever the clock did. */
  const at = events.reduce((m, e) => (e.practiceId === DHIKR ? Math.max(m, e.at) : m), now);
  const out: BarakahEvent[] = [];
  for (const c of items) {
    if (typeof c?.id !== "string" || !c.id || had.has(c.id)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.day) || !Number.isInteger(c.n) || c.n < 1) continue;
    had.add(c.id);
    const total = (totals.get(c.day) ?? valueOn(values, c.day, DHIKR)) + c.n;
    totals.set(c.day, total);
    out.push({ at, day: c.day, practiceId: DHIKR, value: total, watch: c.id });
  }
  return out;
}

const two = (n: number) => String(n).padStart(2, "0");

export function prayerDays(place: Place, method: Method, asr: AsrRule, now: number): Snapshot["prayers"]["days"] {
  const base = new Date(now);
  const out: Snapshot["prayers"]["days"] = [];
  for (let k = -1; k < DAYS_AHEAD; k++) {
    const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + k, 12);
    const t = [...dayAt(place, method, asr, day).times];
    /* A place with no such time that day: the watch is not sent a hole. */
    if (t.every(Number.isFinite)) out.push({ d: `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`, t });
  }
  return out;
}

/* The state for the watch, always whole. `named` are ids to name back beside the newest in the log. */
export function snapshot(from: {
  events: BarakahEvent[];
  today: string;
  lastRead: { surah: number; ayah: number } | null;
  readAt: number;
  prayer: { place: Place; method: Method; asr: AsrRule } | null;
  named: Iterable<string>;
  now: number;
}): Snapshot {
  const { events, lastRead, prayer } = from;
  const newest = events.filter((e) => e.watch).slice(-ACKS).map((e) => e.watch as string);
  return {
    v: 1,
    /* A place from before the watch was there counts as old, so it never covers one read on the watch. */
    read: lastRead ? { surah: lastRead.surah, ayah: lastRead.ayah, at: from.readAt || 1 } : null,
    dhikr: { day: from.today, total: Math.round(valueOn(fold(events), from.today, DHIKR)) },
    acks: [...new Set([...from.named, ...newest])],
    prayers: prayer ? { place: prayer.place.name, days: prayerDays(prayer.place, prayer.method, prayer.asr, from.now) } : { place: "", days: [] },
  };
}
