import { planRevisions, reminderPage } from "@/lib/notifications";
import { passedAndGood, startMonths, statusNow, useQuranStatus } from "@/state/quranStatus";

import { comingDue, creditMaps, dueOn, firstTimes, lostOn, stillGood, toRevise } from "./credit";
import { cleanProgress, mergeProgress } from "./progressMerge";
import { SURAHS } from "./tanzil";

/* Memorized is credit for a month, then a week to recite it again (owner, 17 Dec). */
const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h).getTime();
const { start, ayahs } = SURAHS[111]; // Al-Ikhlaas, four ayahs
const whole = Array.from({ length: ayahs }, (_, i) => start + i);
const marked = (t: number) => [{ type: "surah_status_set" as const, at: t, surah: 112, memorized: true, understood: true }];
const times = (t: number) => Object.fromEntries(whole.map((i) => [i, t]));

it("is due on the same date a month later, and lost a week after that", () => {
  expect(dueOn(at(2027, 1, 1, 15))).toBe(at(2027, 2, 1));
  expect(lostOn(at(2027, 1, 1, 15))).toBe(at(2027, 2, 8));
  expect(dueOn(at(2027, 1, 31, 9))).toBe(at(2027, 2, 28));
  expect(dueOn(at(2026, 12, 18))).toBe(at(2027, 1, 18));
});

it("stays marked through the month and the week, then goes, and understood stays", () => {
  const t = at(2027, 1, 1, 15);
  const e = marked(t);
  const p = times(t);
  const on = (now: number) => creditMaps(e, p, now);
  expect(on(at(2027, 1, 31, 23)).due[start]).toBe(0);
  expect(toRevise(on(at(2027, 1, 31, 23)), p, at(2027, 1, 31, 23))).toEqual([]);
  expect(on(at(2027, 2, 1, 8)).memorized[start]).toBe(1);
  expect(toRevise(on(at(2027, 2, 1, 8)), p, at(2027, 2, 1, 8))).toEqual([{ surah: 112, from: 1, to: 4, days: 7 }]);
  expect(toRevise(on(at(2027, 2, 7, 23)), p, at(2027, 2, 7, 23))).toEqual([{ surah: 112, from: 1, to: 4, days: 1 }]);
  const gone = on(at(2027, 2, 8, 1));
  expect(gone.memorized[start]).toBe(0);
  expect(gone.understood[start]).toBe(1);
  expect(toRevise(gone, p, at(2027, 2, 8, 1))).toEqual([{ surah: 112, from: 1, to: 4, days: 0 }]);
});

it("needs the test again once due, and reciting it brings a lost one back", () => {
  const old = Date.now() - 60 * 86_400_000;
  useQuranStatus.setState({ events: marked(old), passed: whole, passedAt: times(old) });
  expect(statusNow().memorized[start]).toBe(0);
  expect(passedAndGood().size).toBe(0);
  useQuranStatus.getState().markPassed(whole);
  useQuranStatus.getState().setAyahs(whole, "memorized", true);
  expect(statusNow().memorized[start]).toBe(1);
  expect(passedAndGood().size).toBe(4);
  /* Unmarked by mistake and marked again: no second test, and no new month either. */
  const was = useQuranStatus.getState().passedAt[start];
  useQuranStatus.getState().setAyahs(whole, "memorized", false);
  useQuranStatus.getState().setAyahs(whole, "memorized", true);
  expect(useQuranStatus.getState().passedAt[start]).toBe(was);
});

it("marks from before the rule start their month now, spread out, and lose nothing", () => {
  const old = at(2025, 3, 1);
  useQuranStatus.setState({ events: marked(old), passed: whole, passedAt: {} });
  expect(statusNow().memorized[start]).toBe(1);
  startMonths();
  expect(statusNow().memorized[start]).toBe(1);
  expect(useQuranStatus.getState().passedAt[start]).toBeGreaterThan(Date.now() - 1000);
  const all = new Uint8Array(6236).fill(1);
  const spread = firstTimes(all, {}, at(2026, 12, 18));
  expect(new Set(Object.values(spread)).size).toBe(28);
  expect(stillGood([0, 1], spread, at(2026, 12, 20)).size).toBe(2);
  useQuranStatus.setState({ events: [], passed: [], passedAt: {} });
});

it("a backup keeps the later time, so a test on another phone counts", () => {
  const now = Date.now();
  const a = { events: marked(now - 5e9), passed: whole, passedAt: times(now - 5e9), bookmarks: [] };
  const b = { events: [], passed: whole, passedAt: times(now - 1000), bookmarks: [] };
  expect(mergeProgress(a, b).passedAt).toEqual(times(now - 1000));
  expect(mergeProgress(b, a).passedAt).toEqual(times(now - 1000));
  expect(cleanProgress({ ...a, passedAt: { 1: now + 27 * 86_400_000, 2: now + 90 * 86_400_000, x: 5 } }).passedAt).toEqual({ 1: now + 27 * 86_400_000 });
});

it("reminds on the day and two days before it is lost, and opens Progress", () => {
  const t = at(2027, 1, 1);
  const days = comingDue(creditMaps(marked(t), times(t), at(2027, 1, 5)), times(t), at(2027, 1, 5));
  expect(days).toEqual([{ day: at(2027, 2, 1), lost: at(2027, 2, 8), surahs: [112] }]);
  const plans = planRevisions([{ ...days[0], names: ["Al-Ikhlaas"] }], 9, at(2027, 1, 5));
  expect(plans).toEqual([
    { at: at(2027, 2, 1, 9), body: "Time to revise Al-Ikhlaas. Recite it from memory to keep it." },
    { at: at(2027, 2, 6, 9), body: "Two days left to revise Al-Ikhlaas." },
  ]);
  expect(planRevisions([{ ...days[0], names: ["A", "B", "C"] }], 9, at(2027, 2, 1, 10))).toHaveLength(1);
  expect(reminderPage("durus-slot-again-5")).toBe("/map");
});
