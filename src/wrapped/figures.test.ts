import { climb, DAYS, ENOUGH, figuresOf, has, inSeason, LAUNCH_DAY, pagesFor, timeWords, type Raw } from "./figures";

const none: Raw = { readLog: {}, spent: {}, passedAt: {}, barakah: [], words: 0, share: 0, began: [] };
const upTo = (n: number) => Array.from({ length: n }, (_, k) => k);

it("counts the days Durus had in 2026", () => {
  expect(Math.round((Date.parse("2027-01-01") - Date.parse(LAUNCH_DAY)) / 86_400_000)).toBe(DAYS);
});

const ALWAYS = ["open", "days", "early", "time", "ayahs", "words", "heart", "flower", "wish", "end"];

it("tells everyone the same story, an empty year too", () => {
  const f = figuresOf({ ...none, began: [new Date(2026, 11, 20).getTime()] });
  expect(f.first).toBe("2026-12-20");
  expect(pagesFor(f)).toEqual(ALWAYS);
  expect(Object.values(has).map((x) => x(f))).toEqual([false, false, false, false]);
});

it("says each number from its threshold, and not a step before", () => {
  const at: Raw = {
    readLog: { "2026-12-20": [0], "2026-12-21": [0] },
    spent: { "2026-12-20": { read: 20, listen: 20, recite: 20 } },
    passedAt: { 0: new Date(2026, 11, 20).getTime() },
    barakah: [1, 2, 3].map((d) => ({ day: `2026-12-2${d}`, practiceId: "fajr", value: 1 })),
    words: ENOUGH.words,
    share: 0.05,
    began: [],
  };
  expect(pagesFor(figuresOf(at)).slice(3, -3)).toEqual(["time", "ayahs", "surah", "words", "heart"]);
  expect(Object.values(has).every((x) => x(figuresOf(at)))).toBe(true);
  const under: Raw = {
    readLog: {},
    spent: { "2026-12-20": { read: 59, listen: 0, recite: 0 } },
    passedAt: {},
    /* Ticked and unticked again is not a third. */
    barakah: [...at.barakah, { day: "2026-12-23", practiceId: "fajr", value: 0 }],
    words: ENOUGH.words - 1,
    share: 0.05,
    began: [],
  };
  expect(pagesFor(figuresOf(under))).toEqual(ALWAYS);
  expect(Object.values(has).some((x) => x(figuresOf(under)))).toBe(false);
});

it("ends with 2026, however late it is opened", () => {
  const f = figuresOf({
    ...none,
    readLog: { "2026-12-31": upTo(12), "2027-01-01": upTo(50), "2027-01-02": upTo(50) },
    spent: { "2026-12-31": { read: 360, listen: 0, recite: 0 }, "2027-01-02": { read: 9000, listen: 0, recite: 0 } },
    passedAt: { 1: new Date(2026, 11, 31, 23, 59).getTime(), 2: new Date(2027, 0, 1, 0, 1).getTime() },
    barakah: [{ day: "2027-01-01", practiceId: "fajr", value: 1 }],
  });
  expect(f).toMatchObject({ ayahs: 12, minutes: 6, byHeart: 1, good: 0, surah: null });
});

it("is not for someone who began in 2027", () => {
  expect(figuresOf({ ...none, readLog: { "2027-01-02": [1] }, began: [new Date(2027, 0, 2).getTime(), "2027-01-02", null] }).first).toBeNull();
});

it("comes in January 2027 only", () => {
  expect(inSeason(new Date(2026, 11, 31, 23, 59))).toBe(false);
  expect(inSeason(new Date(2027, 0, 1, 0, 0))).toBe(true);
  expect(inSeason(new Date(2027, 1, 1))).toBe(false);
});

it("climbs to the time in round steps, longer each time, and ends on it", () => {
  const said = (m: number) => climb(m).map((x) => `${x.n} ${x.unit}`);
  expect(said(1)).toEqual(["5 seconds", "15 seconds", "30 seconds", "1 minute"]);
  expect(said(60)).toEqual(["5 seconds", "15 seconds", "30 seconds", "1 minute", "2 minutes", "5 minutes", "10 minutes", "20 minutes", "30 minutes", "45 minutes", "1 hour"]);
  for (const m of [7, 20, 59, 90, 119, 180, 2500, 9000]) {
    const t = timeWords(m);
    expect(said(m).filter((x) => x === `${t.n} ${t.unit}`)).toHaveLength(1);
    expect(said(m).at(-1)).toBe(`${t.n} ${t.unit}`);
  }
});

it("says time plainly", () => {
  expect(timeWords(25)).toEqual({ n: "25", unit: "minutes" });
  expect(timeWords(119)).toEqual({ n: "1", unit: "hour" });
  expect(timeWords(180)).toEqual({ n: "3", unit: "hours" });
});
