import { dayNumber, HADITHS, hadithTimeline, pickHadith } from "./hadith";

describe("the hadith list", () => {
  it("has enough for a month and more without a repeat", () => {
    expect(HADITHS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(HADITHS.map((h) => h.text)).size).toBe(HADITHS.length);
    expect(new Set(HADITHS.map((h) => h.url)).size).toBe(HADITHS.length);
  });

  it.each(HADITHS.map((h) => [h.source, h] as const))("%s: short, from Bukhari or Muslim, with its page", (_source, h) => {
    expect(h.text.length).toBeGreaterThanOrEqual(15);
    expect(h.text.length).toBeLessThanOrEqual(95);
    expect(h.text).toMatch(/^[A-Z]/);
    expect(h.text).toMatch(/[.!?]$/);
    /* Plain letters only: nothing the Lock Screen font lacks, and no long dashes. */
    expect(h.text).toMatch(/^[A-Za-z0-9 ,.:;'()!?-]+$/);
    const m = /^(Bukhari|Muslim) ([0-9]+[a-z]?)$/.exec(h.source);
    expect(m).not.toBeNull();
    expect(h.url).toBe(`https://sunnah.com/${(m as RegExpExecArray)[1].toLowerCase()}:${(m as RegExpExecArray)[2]}`);
  });
});

describe("the day's hadith", () => {
  it("is the same all day, on any phone showing that date", () => {
    const morning = pickHadith(new Date(2026, 11, 18, 0, 0, 1));
    const night = pickHadith(new Date(2026, 11, 18, 23, 59, 59));
    expect(night).toBe(morning);
    /* Only the calendar date counts, not the time zone the phone is in. */
    expect(dayNumber(new Date(2026, 11, 18, 3))).toBe(Math.floor(Date.UTC(2026, 11, 18) / 86_400_000));
  });

  it("moves on at midnight, one step through the list each day", () => {
    const a = HADITHS.indexOf(pickHadith(new Date(2026, 11, 18, 23, 59, 59)));
    const b = HADITHS.indexOf(pickHadith(new Date(2026, 11, 19, 0, 0, 0)));
    expect(b).toBe((a + 1) % HADITHS.length);
  });

  it("does not repeat within the length of the list", () => {
    const seen = new Set<string>();
    for (let k = 0; k < HADITHS.length; k++) seen.add(pickHadith(new Date(2027, 0, 1 + k, 12)).text);
    expect(seen.size).toBe(HADITHS.length);
  });

  it("is never out of range, across years, clock changes and dates before 1970", () => {
    for (let k = -800; k < 4000; k++) {
      const h = pickHadith(new Date(1969, 0, 1 + k * 5, k % 24));
      expect(h && typeof h.text).toBe("string");
    }
    expect(pickHadith(new Date(2026, 11, 18), HADITHS.slice(0, 1))).toBe(HADITHS[0]);
  });
});

describe("the hadith timeline", () => {
  const now = new Date(2026, 11, 18, 15, 20).getTime();
  const entries = hadithTimeline(now);

  it("starts now with today's, then turns at each local midnight for a month", () => {
    expect(entries.length).toBe(30);
    expect(entries[0].date.getTime()).toBe(now);
    expect(entries[0].props.text).toBe(pickHadith(new Date(now)).text);
    for (let k = 1; k < entries.length; k++) {
      const d = entries[k].date;
      expect([d.getHours(), d.getMinutes(), d.getSeconds()]).toEqual([0, 0, 0]);
      expect(dayNumber(d)).toBe(dayNumber(new Date(now)) + k);
      expect(entries[k].props).toEqual({ text: pickHadith(d).text, source: pickHadith(d).source });
      expect(entries[k].props.text).not.toBe(entries[k - 1].props.text);
    }
  });

  it("carries only the text and its source", () => {
    for (const e of entries) expect(Object.keys(e.props).sort()).toEqual(["source", "text"]);
  });
});
