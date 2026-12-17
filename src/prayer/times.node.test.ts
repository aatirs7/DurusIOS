/**
 * @jest-environment node
 */
import { asrFor, dayAt, methodFor, standing } from "./times";
import { momentAt, timeline } from "./timeline";

const NYC = { lat: 40.71, lng: -74.01, name: "New York", country: "US" };

describe("prayer times", () => {
  it("picks the method and Asr most people use in the country", () => {
    expect(methodFor("US")).toBe("NorthAmerica");
    expect(methodFor("pk")).toBe("Karachi");
    expect(methodFor(undefined)).toBe("MuslimWorldLeague");
    expect(asrFor("PK")).toBe("hanafi");
    expect(asrFor("GB")).toBe("standard");
  });

  it("puts the five prayers in order within the day", () => {
    const d = dayAt(NYC, "NorthAmerica", "standard", new Date(2026, 5, 21, 12));
    for (let i = 1; i < 5; i++) expect(d.times[i]).toBeGreaterThan(d.times[i - 1]);
    expect(d.sunrise).toBeGreaterThan(d.times[0]);
    expect(d.sunrise).toBeLessThan(d.times[1]);
  });

  it("Hanafi Asr comes later than the standard one", () => {
    const day = new Date(2026, 2, 10, 12);
    expect(dayAt(NYC, "NorthAmerica", "hanafi", day).times[2]).toBeGreaterThan(dayAt(NYC, "NorthAmerica", "standard", day).times[2]);
  });

  it("after Isha the next prayer is tomorrow's Fajr", () => {
    const today = dayAt(NYC, "NorthAmerica", "standard", new Date(2026, 5, 21, 12));
    const tomorrow = dayAt(NYC, "NorthAmerica", "standard", new Date(2026, 5, 22, 12));
    const st = standing(today, tomorrow, today.times[4] + 60_000);
    expect(st.next).toBe(0);
    expect(st.nextAt).toBe(tomorrow.times[0]);
    const mid = standing(today, tomorrow, today.times[1] + 60_000);
    expect(mid).toMatchObject({ current: 1, next: 2, nextAt: today.times[2] });
  });

  it("builds a widget timeline that is ordered and always points ahead", () => {
    const now = new Date(2026, 11, 14, 10).getTime();
    const t = timeline(NYC, "NorthAmerica", "standard", now);
    expect(t.length).toBeGreaterThan(12);
    for (let i = 1; i < t.length; i++) expect(t[i].date.getTime()).toBeGreaterThanOrEqual(t[i - 1].date.getTime());
    for (const e of t) {
      expect(e.props.nextAt).toBeGreaterThan(e.date.getTime());
      expect(e.props.prevAt).toBeLessThanOrEqual(e.date.getTime());
      expect(e.props.sky.top).toMatch(/^#/);
    }
    expect(momentAt(NYC, "NorthAmerica", "standard", now).names[0]).toBe("Fajr");
  });
});

describe("Fajr ends at sunrise", () => {
  const day = new Date(2026, 11, 16, 12);
  const t = dayAt(NYC, "NorthAmerica", "standard", day);
  it("is due until sunrise, counting down to sunrise", () => {
    const p = momentAt(NYC, "NorthAmerica", "standard", t.times[0] + 60_000);
    expect(p.current).toBe(0);
    expect(p.endsAt).toBe(t.sunrise);
  });
  it("is no longer due after sunrise: Dhuhr is next", () => {
    const p = momentAt(NYC, "NorthAmerica", "standard", t.sunrise + 60_000);
    expect(p.current).toBe(-1);
    expect(p.next).toBe(1);
  });
  it("the widget updates at sunrise", () => {
    const entries = timeline(NYC, "NorthAmerica", "standard", t.times[0] - 60_000);
    expect(entries.some((e) => e.date.getTime() === t.sunrise + 1000)).toBe(true);
  });
});
