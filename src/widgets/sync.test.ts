import { timeline, TIMELINE_DAYS } from "@/prayer/timeline";

import { forgetWritten, sameAsWritten } from "./sync";

const NYC = { name: "New York", lat: 40.7128, lng: -74.006, country: "US" } as never;

describe("widget timeline writes", () => {
  beforeEach(() => forgetWritten());

  it("hands the widget five days, not ten", () => {
    const now = new Date(2026, 11, 19, 10).getTime();
    const t = timeline(NYC, "NorthAmerica", "standard", now);
    expect(TIMELINE_DAYS).toBe(5);
    expect(t.length).toBeGreaterThan(20);
    expect(t.length).toBeLessThan(40);
    expect(t[t.length - 1].date.getTime() - now).toBeGreaterThan(4 * 86_400_000);
  });

  it("skips a write whose entries are the same, a minute later", () => {
    const now = new Date(2026, 11, 19, 10).getTime();
    expect(sameAsWritten(timeline(NYC, "NorthAmerica", "standard", now), now)).toBe(false);
    expect(sameAsWritten(timeline(NYC, "NorthAmerica", "standard", now + 60_000), now + 60_000)).toBe(true);
  });

  it("writes again once a prayer time has passed", () => {
    const now = new Date(2026, 11, 19, 10).getTime();
    const first = timeline(NYC, "NorthAmerica", "standard", now);
    expect(sameAsWritten(first, now)).toBe(false);
    const later = first[1].date.getTime() + 60_000;
    expect(sameAsWritten(timeline(NYC, "NorthAmerica", "standard", later), later)).toBe(false);
  });

  it("writes again when a mark changes", () => {
    const now = new Date(2026, 11, 19, 10).getTime();
    const t = timeline(NYC, "NorthAmerica", "standard", now);
    expect(sameAsWritten(t.map((e) => ({ date: e.date, props: { ...e.props, marks: [0, 0, 0, 0, 0] } })), now)).toBe(false);
    expect(sameAsWritten(t.map((e) => ({ date: e.date, props: { ...e.props, marks: [1, 0, 0, 0, 0] } })), now + 1000)).toBe(false);
  });

  it("writes the same entries again after half an hour, so opening the app can wake a stuck widget", () => {
    const t = [{ date: new Date(0), props: { a: 1 } }];
    expect(sameAsWritten(t, 0)).toBe(false);
    expect(sameAsWritten(t, 29 * 60_000)).toBe(true);
    expect(sameAsWritten(t, 31 * 60_000)).toBe(false);
  });
});
