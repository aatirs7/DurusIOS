import { pageOf } from "@/quran/pages";
import { refOf } from "@/quran/text";

/*
  The year in Durus (owner, 28 Dec): what a person's story says, worked out on
  the phone from what the phone already keeps. Nothing is sent anywhere.

  The rule under all of it (owner): someone who hardly used Durus must never
  feel ashamed. So a page about the person is there only when there is
  something good to say; there is no zero, no "you missed", no rank, no streak
  and no "out of 16 days" anywhere.

  There is one wrapped, the same story for everyone (owner, 28 Dec: "just have
  one even if it's light"). Its four pages about time, ayahs, words and the
  heart always come; with a number when there is one, and with something of the
  Quran's own in its place when there is not. Two more come only with a number.
*/
export const YEAR = 2026;
/* The App Store release, and the days Durus had in 2026 from it. */
export const LAUNCH_DAY = "2026-12-16";
export const DAYS = 16;

export type Raw = {
  readLog: Record<string, number[]>;
  spent: Record<string, { read: number; listen: number; recite: number }>;
  /* When each ayah was last said from memory, ms. */
  passedAt: Record<number, number>;
  barakah: { day: string; practiceId: string; value: number }[];
  /* Words known now, and the share of the Quran's words they make up (0 to 1). */
  words: number;
  share: number;
  /* Every hint of when the person began: ms, or a day. */
  began: (number | string | null | undefined)[];
};

export type Figures = {
  /* The first day in 2026, or null for someone who came later. */
  first: string | null;
  minutes: number;
  ayahs: number;
  /* Mushaf pages an ayah was read on. */
  pages: number[];
  surah: number | null;
  /* On how many days they were in it. */
  surahDays: number;
  /* On how many days each ayah was read, by its place in the Quran. */
  seen: Record<number, number>;
  words: number;
  share: number;
  byHeart: number;
  good: number;
};

const dayOf = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/* By the phone's own days, so the first of January opened on the third still ends on the thirty-first. */
const inYear = (day: string) => day.startsWith(`${YEAR}-`);

export function figuresOf(r: Raw): Figures {
  const ayahs = new Set<number>();
  const seen: Record<number, number> = {};
  const surahDays = new Map<number, { days: Set<string>; ayahs: number }>();
  for (const [day, list] of Object.entries(r.readLog)) {
    if (!inYear(day)) continue;
    for (const g of list) {
      ayahs.add(g);
      seen[g] = (seen[g] ?? 0) + 1;
      const s = refOf(g).surah;
      const x = surahDays.get(s) ?? { days: new Set<string>(), ayahs: 0 };
      x.days.add(day);
      x.ayahs++;
      surahDays.set(s, x);
    }
  }
  /* "Came back to" is by days, so one long sitting does not decide it. */
  const top = [...surahDays].filter(([, x]) => x.days.size >= 2).sort((a, b) => b[1].days.size - a[1].days.size || b[1].ayahs - a[1].ayahs)[0];
  const seconds = Object.entries(r.spent).reduce((n, [day, d]) => (inYear(day) ? n + d.read + d.listen + d.recite : n), 0);
  const good = new Set(r.barakah.filter((e) => inYear(e.day) && e.value > 0).map((e) => `${e.day}:${e.practiceId}`));
  for (const e of r.barakah) if (e.value <= 0) good.delete(`${e.day}:${e.practiceId}`);
  const days = r.began
    .map((b) => (typeof b === "number" ? dayOf(b) : b))
    .concat(Object.keys(r.readLog), Object.keys(r.spent))
    .filter((d): d is string => !!d && inYear(d))
    .sort();
  return {
    first: days[0] ?? null,
    minutes: Math.floor(seconds / 60),
    ayahs: ayahs.size,
    pages: [...new Set([...ayahs].map(pageOf))].sort((a, b) => a - b),
    surah: top ? top[0] : null,
    surahDays: top ? top[1].days.size : 0,
    seen,
    words: r.words,
    share: r.share,
    byHeart: Object.values(r.passedAt).filter((at) => inYear(dayOf(at))).length,
    good: good.size,
  };
}

/* At least this much before a number is said. */
export const ENOUGH = { minutes: 1, ayahs: 1, words: 10, byHeart: 1, good: 3 };

export type PageKey = "open" | "days" | "early" | "time" | "ayahs" | "surah" | "words" | "heart" | "good" | "flower" | "wish" | "end";

export const has = {
  time: (f: Figures) => f.minutes >= ENOUGH.minutes,
  ayahs: (f: Figures) => f.ayahs >= ENOUGH.ayahs,
  words: (f: Figures) => f.words >= ENOUGH.words && f.share >= 0.01,
  heart: (f: Figures) => f.byHeart >= ENOUGH.byHeart,
};

export function pagesFor(f: Figures): PageKey[] {
  return [
    "open",
    "days",
    "early",
    "time",
    "ayahs",
    ...(f.surah !== null ? (["surah"] as const) : []),
    "words",
    "heart",
    "flower",
    "wish",
    "end",
  ];
}

/* "25 minutes", "1 hour", "3 hours": rounded down, never a boast. */
export function timeWords(minutes: number): { n: string; unit: string } {
  if (minutes < 60) return { n: String(minutes), unit: minutes === 1 ? "minute" : "minutes" };
  const h = Math.floor(minutes / 60);
  return { n: String(h), unit: h === 1 ? "hour" : "hours" };
}

/*
  The time as it climbs while the flower is held (owner, 31 Dec: "5 seconds,
  1 minute, 20 minutes, 30 minutes"): round steps, each one longer than the
  last, and the person's own time as the end of them.
*/
const STEPS = [5, 15, 30, ...[1, 2, 5, 10, 20, 30, 45].map((m) => m * 60), ...[1, 2, 3, 5, 10, 20, 30, 50, 75, 100, 150, 200, 300].map((h) => h * 3600)];
export function climb(minutes: number): { n: string; unit: string }[] {
  /* Hours are said rounded down, so the steps stop short of the hour said. */
  const end = (minutes < 60 ? minutes : Math.floor(minutes / 60) * 60) * 60;
  return [...STEPS.filter((s) => s < end).map((s) => (s < 60 ? { n: String(s), unit: "seconds" } : timeWords(s / 60))), timeWords(minutes)];
}

/* When it may come by itself: January 2027 by the phone's clock, for people who began in 2026. */
export function inSeason(now: Date): boolean {
  return now.getFullYear() === YEAR + 1 && now.getMonth() === 0;
}
