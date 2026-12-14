import type { BarakahEvent } from "@/engine/barakah";

import { marksFor, widgetTaps } from "./marks";

const ev = (at: number, day: string, practiceId: string, value: number): BarakahEvent => ({ at, day, practiceId, value });

describe("widget prayer marks", () => {
  it("reads the day's marks from the log, latest wins", () => {
    const events = [ev(1, "2026-12-14", "fajr", 0.5), ev(2, "2026-12-14", "fajr", 1), ev(3, "2026-12-14", "prayer:asr", 0.5), ev(4, "2026-12-13", "prayer:isha", 1)];
    expect(marksFor(events, "2026-12-14")).toEqual([1, 0, 0.5, 0, 0]);
  });

  it("takes taps the log does not have, once, keeping the newest per prayer", () => {
    const entries = [
      { props: { day: "2026-12-14", marks: [0, 1, 0, 0, 0], taps: [0, 100, 0, 0, 0] } },
      { props: { day: "2026-12-14", marks: [0, 0.5, 0, 0, 0], taps: [0, 90, 0, 0, 0] } },
      { props: { day: "2026-12-15", marks: [0, 0, 0, 0, 0], taps: [0, 0, 0, 0, 0] } },
      { props: null },
    ];
    const got = widgetTaps(entries, []);
    expect(got).toEqual([ev(100, "2026-12-14", "prayer:dhuhr", 1)]);
    /* Once logged it is not taken again. */
    expect(widgetTaps(entries, got)).toEqual([]);
  });

  it("ignores a widget tap older than a change made in the app", () => {
    const entries = [{ props: { day: "2026-12-14", marks: [1, 0, 0, 0, 0], taps: [50, 0, 0, 0, 0] } }];
    expect(widgetTaps(entries, [ev(60, "2026-12-14", "fajr", 0)])).toEqual([]);
    expect(widgetTaps(entries, [ev(40, "2026-12-14", "fajr", 0)])).toEqual([ev(50, "2026-12-14", "fajr", 1)]);
  });

  it("keeps a cleared mark (value 0) as a real change", () => {
    const entries = [{ props: { day: "2026-12-14", marks: [0, 0, 0, 0, 0], taps: [70, 0, 0, 0, 0] } }];
    expect(widgetTaps(entries, [ev(10, "2026-12-14", "fajr", 1)])).toEqual([ev(70, "2026-12-14", "fajr", 0)]);
  });
});
