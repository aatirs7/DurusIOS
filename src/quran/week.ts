import type { Spent } from "@/state/timeSpent";

import { readingWeek } from "./progress";
import type { StatusEvent, StatusMaps } from "./status";
import { SURAHS } from "./tanzil";

/*
  What the Week page shows (src/components/WeekPage.tsx): the last seven
  days, from what the phone already keeps: ayahs read per day, time spent,
  marks, and passages revised.
*/
export type WeekDay = { day: string; ayahs: number } & Spent;
export type Week = {
  days: WeekDay[];
  /* Seconds in all, and ayahs, this week and the one before. */
  seconds: number;
  ayahs: number;
  before: number;
  /* Days in a row with something read or done, to today (or yesterday, with today still open). */
  streak: number;
  memorized: number;
  revised: number;
  /* The surah most of its ayahs came from. */
  mostly: { surah: number; ayahs: number } | null;
  /* Ayahs read, as global indexes, each once. */
  places: number[];
};

const NONE: Spent = { read: 0, listen: 0, recite: 0 };
export const secondsOf = (d: Spent) => d.read + d.listen + d.recite;

const back = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

export function weekOf(p: { log: Record<string, number[]>; spent: Record<string, Spent>; events: StatusEvent[]; maps: StatusMaps; revisions: Record<string, { last: number }>; today: string; since: number }): Week {
  const days = readingWeek(p.log, p.today).map((d) => ({ day: d.day, ayahs: d.count, ...(p.spent[d.day] ?? NONE) }));
  const places = [...new Set(days.flatMap((d) => p.log[d.day] ?? []))].sort((a, b) => a - b);
  const bySurah = new Map<number, number>();
  let s = 0;
  for (const g of places) {
    while (s < 113 && SURAHS[s + 1].start <= g) s++;
    bySurah.set(s + 1, (bySurah.get(s + 1) ?? 0) + 1);
  }
  const top = [...bySurah].sort((a, b) => b[1] - a[1])[0];
  const fresh = new Set<number>();
  for (const e of p.events) {
    if (e.at < p.since || !e.memorized) continue;
    const [from, to] = e.type === "surah_status_set" ? [SURAHS[e.surah - 1].start, SURAHS[e.surah - 1].start + SURAHS[e.surah - 1].ayahs] : [e.index, e.index + 1];
    for (let i = from; i < to; i++) if (p.maps.memorized[i] === 1) fresh.add(i);
  }
  const busy = (d: string) => (p.log[d]?.length ?? 0) > 0 || secondsOf(p.spent[d] ?? NONE) >= 60;
  let streak = 0;
  for (let d = busy(p.today) ? p.today : back(p.today, 1); busy(d); d = back(d, 1)) streak++;
  return {
    days,
    seconds: days.reduce((n, d) => n + secondsOf(d), 0),
    ayahs: days.reduce((n, d) => n + d.ayahs, 0),
    before: readingWeek(p.log, back(p.today, 7)).reduce((n, d) => n + d.count, 0),
    streak,
    memorized: fresh.size,
    revised: Object.values(p.revisions).filter((r) => r.last >= p.since).length,
    mostly: top ? { surah: top[0], ayahs: top[1] } : null,
    places,
  };
}

/* Runs of ayahs next to each other, as shares of the whole Quran, for the line of where you read. */
export function runsOf(places: number[], total: number): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  for (const g of places) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.to - g / total) < 1e-9) last.to = (g + 1) / total;
    else out.push({ from: g / total, to: (g + 1) / total });
  }
  return out;
}

export function spell(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m < 60) return seconds > 0 && m === 0 ? "Under 1 min" : `${m} min`;
  return m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
