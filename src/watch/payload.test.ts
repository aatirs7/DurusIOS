import type { BarakahEvent } from "@/engine/barakah";

import { DAYS_AHEAD, parse, prayerDays, snapshot, takeCounts, type WatchCount } from "./payload";

const DAY = "2027-01-01";
const run = (id: string, n: number, day = DAY): WatchCount => ({ id, day, n, at: 5 });
const ev = (at: number, value: number, day = DAY, practiceId = "istighfar"): BarakahEvent => ({ at, day, practiceId, value });
const NYC = { name: "New York", lat: 40.7128, lng: -74.006, country: "US" };
const base = { today: DAY, lastRead: null, readAt: 0, prayer: null, named: [], now: 1000 };

describe("counts from the watch", () => {
  it("adds each run to the day's total", () => {
    const got = takeCounts([ev(1, 40)], [run("a", 33), run("b", 7), run("c", 5, "2026-12-31")], 100);
    expect(got.map((e) => [e.day, e.value, e.watch])).toEqual([[DAY, 73, "a"], [DAY, 80, "b"], ["2026-12-31", 5, "c"]]);
    expect(snapshot({ ...base, events: [ev(1, 40), ...got] }).dhikr).toEqual({ day: DAY, total: 80 });
  });

  it("adds a run once, however often it comes", () => {
    const log = takeCounts([], [run("a", 33), run("a", 33)], 100);
    expect(log).toHaveLength(1);
    expect(takeCounts(log, [run("a", 33)], 200)).toEqual([]);
  });

  it("still adds it once after the day was cleared on the phone", () => {
    const log = [...takeCounts([], [run("a", 33)], 100), ev(150, 0)];
    expect(takeCounts(log, [run("a", 33), run("b", 2)], 200).map((e) => e.value)).toEqual([2]);
  });

  it("is the latest word even if the phone's clock went back", () => {
    const log = [ev(5000, 10)];
    const all = [...log, ...takeCounts(log, [run("a", 1)], 100)];
    expect(snapshot({ ...base, events: all }).dhikr.total).toBe(11);
  });

  it("leaves other practices alone and passes over what is not a count", () => {
    const bad = [run("", 1), run("x", 0), run("y", 1.5), run("z", 1, "today"), null as never];
    expect(takeCounts([ev(1, 9, DAY, "salawat")], [...bad, run("a", 1)], 100).map((e) => e.value)).toEqual([1]);
  });
});

describe("the state for the watch", () => {
  it("names the counts it holds, and any asked for", () => {
    const events = takeCounts([], [run("a", 1), run("b", 1)], 100);
    expect(snapshot({ ...base, events, named: ["old"] }).acks).toEqual(["old", "a", "b"]);
  });

  it("sends a month of five times, from yesterday", () => {
    const now = new Date(2027, 0, 1, 9).getTime();
    const days = prayerDays(NYC, "NorthAmerica", "standard", now);
    expect(days).toHaveLength(DAYS_AHEAD + 1);
    expect(days[0].d).toBe("2026-12-31");
    expect(days[1].d).toBe("2027-01-01");
    const all = days.flatMap((d) => d.t);
    expect(all).toHaveLength(155);
    expect([...all].sort((a, b) => a - b)).toEqual(all);
    expect(all.at(-1)! - now).toBeGreaterThan(29 * 86_400_000);
  });

  it("sends no times when there is no place, and no day with a hole in it", () => {
    expect(snapshot({ ...base, events: [] }).prayers).toEqual({ place: "", days: [] });
    for (const d of prayerDays({ name: "Svalbard", lat: 78.2, lng: 15.6 }, "MuslimWorldLeague", "standard", new Date(2027, 5, 21).getTime())) {
      expect(d.t.every(Number.isFinite)).toBe(true);
    }
  });

  it("treats a place with no time on it as old", () => {
    expect(snapshot({ ...base, events: [], lastRead: { surah: 2, ayah: 3 } }).read).toEqual({ surah: 2, ayah: 3, at: 1 });
  });

  it("fits what the system will carry", () => {
    const events = takeCounts([], Array.from({ length: 300 }, (_, i) => run(`00000000-0000-0000-0000-${String(i).padStart(12, "0")}`, 1)), 100);
    const s = snapshot({ ...base, events, prayer: { place: NYC, method: "NorthAmerica", asr: "standard" }, now: new Date(2027, 0, 1).getTime() });
    expect(s.acks).toHaveLength(200);
    expect(JSON.stringify(s).length).toBeLessThan(60_000);
  });
});

describe("reading a message", () => {
  it("knows a real ayah from one that is not", () => {
    expect(parse('{"t":"read","surah":2,"ayah":286,"at":5}')).toEqual({ t: "read", surah: 2, ayah: 286, at: 5 });
    for (const bad of ['{"t":"read","surah":2,"ayah":287,"at":5}', '{"t":"read","surah":115,"ayah":1,"at":5}', '{"t":"read","surah":0,"ayah":1,"at":5}', "null", "x", '{"t":"new"}']) expect(parse(bad)).toBeNull();
  });
});
