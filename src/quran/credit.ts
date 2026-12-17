import { foldStatus, type StatusEvent, type StatusMaps } from "./status";
import { SURAHS } from "./tanzil";

/*
  Memorized is credit for a month (owner, 17 Dec): an ayah recited from memory
  counts for one calendar month, then Durus asks for it again, and after
  another week without it the mark is lost until it is recited.

  Nothing is erased. `passedAt` (src/state/quranStatus.ts) holds when each ayah
  was last said from memory, and what has run out is worked out from it here,
  so a late test on another phone still counts. An ayah with no time has not
  begun its month yet and counts as fresh.
*/
export const GRACE_DAYS = 7;
const DAY = 86_400_000;

export type PassedAt = Readonly<Record<number, number>>;
export type CreditMaps = StatusMaps & { due: Uint8Array; lapsed: Uint8Array };

/* Ayahs passed together share one time, so a whole Quran is only a few hundred different ones. */
const dues = new Map<number, number>();
/* The day it is asked for again: the same date next month, or that month's last day, from midnight. */
export function dueOn(at: number): number {
  const have = dues.get(at);
  if (have !== undefined) return have;
  const d = new Date(at);
  const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate();
  const out = new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), last)).getTime();
  if (dues.size > 5000) dues.clear();
  dues.set(at, out);
  return out;
}
/* The day it is lost: a week after that. */
export function lostOn(at: number): number {
  const d = new Date(dueOn(at));
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + GRACE_DAYS).getTime();
}

let last: { events: StatusEvent[]; passedAt: PassedAt; day: number; maps: CreditMaps } | null = null;

/* The marks as they stand now: foldStatus without what has run out. Never changed by callers. */
export function creditMaps(events: StatusEvent[], passedAt: PassedAt, now = Date.now()): CreditMaps {
  const day = new Date(now).setHours(0, 0, 0, 0);
  if (last && last.events === events && last.passedAt === passedAt && last.day === day) return last.maps;
  const raw = foldStatus(events);
  const memorized = raw.memorized.slice();
  const due = new Uint8Array(memorized.length);
  const lapsed = new Uint8Array(memorized.length);
  for (let i = 0; i < memorized.length; i++) {
    if (memorized[i] !== 1) continue;
    const at = passedAt[i];
    if (at === undefined || now < dueOn(at)) continue;
    if (now < lostOn(at)) due[i] = 1;
    else {
      memorized[i] = 0;
      lapsed[i] = 1;
    }
  }
  const maps = { memorized, understood: raw.understood, due, lapsed };
  last = { events, passedAt, day, maps };
  return maps;
}

/* Passed, and still inside its month: these need no test to be marked. */
export function stillGood(passed: readonly number[], passedAt: PassedAt, now = Date.now()): Set<number> {
  return new Set(passed.filter((i) => passedAt[i] === undefined || now < dueOn(passedAt[i])));
}

/* A stretch of a surah to recite again. `days` left to keep it; 0 once it is lost. */
export type ToRevise = { surah: number; from: number; to: number; days: number };

/* One stretch per surah, the soonest to be lost first, then those already lost. */
export function toRevise(maps: CreditMaps, passedAt: PassedAt, now = Date.now()): ToRevise[] {
  const out: ToRevise[] = [];
  for (const x of SURAHS) {
    const asks = (a: number) => maps.due[x.start + a - 1] === 1 || maps.lapsed[x.start + a - 1] === 1;
    let from = 1;
    while (from <= x.ayahs && !asks(from)) from++;
    if (from > x.ayahs) continue;
    let to = from;
    while (to < x.ayahs && asks(to + 1)) to++;
    let days = Infinity;
    for (let a = from; a <= to; a++) if (maps.due[x.start + a - 1] === 1) days = Math.min(days, Math.ceil((lostOn(passedAt[x.start + a - 1]) - now) / DAY));
    out.push({ surah: x.n, from, to, days: days === Infinity ? 0 : Math.max(1, days) });
  }
  return out.sort((a, b) => (a.days || 1000) - (b.days || 1000) || a.surah - b.surah);
}

/* The days surahs fall due from now on, soonest first, for the reminders. */
export function comingDue(maps: CreditMaps, passedAt: PassedAt, now = Date.now()): { day: number; lost: number; surahs: number[] }[] {
  const days = new Map<number, { day: number; lost: number; surahs: number[] }>();
  for (const x of SURAHS) {
    let first = Infinity;
    for (let i = x.start; i < x.start + x.ayahs; i++) if (maps.memorized[i] === 1 && passedAt[i] !== undefined) first = Math.min(first, passedAt[i]);
    if (first === Infinity) continue;
    const day = dueOn(first);
    const at = days.get(day) ?? { day, lost: lostOn(first), surahs: [] };
    at.surahs.push(x.n);
    days.set(day, at);
  }
  return [...days.values()].filter((d) => d.lost > now).sort((a, b) => a.day - b.day);
}

/*
  Times for marks made before this rule: their month starts now, spread over
  four weeks by surah so that they are not all asked for on one day.
*/
export function firstTimes(memorized: Uint8Array, passedAt: PassedAt, now = Date.now()): Record<number, number> {
  const out: Record<number, number> = {};
  for (const x of SURAHS)
    for (let i = x.start; i < x.start + x.ayahs; i++) if (memorized[i] === 1 && passedAt[i] === undefined) out[i] = now + (x.n % 28) * DAY;
  return out;
}
