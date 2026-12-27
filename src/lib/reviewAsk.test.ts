import { daysApart, reviewAskDue } from "./rating";

/* The ask for a review: from the second day of use, then every other day, never after going to write one. */
describe("reviewAskDue", () => {
  const T = 1_800_000_000_000;
  const DAY = 86_400_000;
  it("asks someone who has opened Durus on two days, and not on the first", () => {
    expect(reviewAskDue({ times: 0, at: null, done: false }, 1, T)).toBe(false);
    expect(reviewAskDue({ times: 0, at: null, done: false }, 2, T)).toBe(true);
  });
  it("comes back every other day after Maybe later, and keeps coming", () => {
    expect(reviewAskDue({ times: 1, at: T, done: false }, 9, T + 1 * DAY)).toBe(false);
    expect(reviewAskDue({ times: 1, at: T, done: false }, 9, T + 2 * DAY)).toBe(true);
    expect(reviewAskDue({ times: 7, at: T, done: false }, 9, T + 2 * DAY)).toBe(true);
  });
  it("counts days on the calendar, not hours", () => {
    const night = new Date(2027, 0, 5, 23, 0).getTime();
    expect(daysApart(night, new Date(2027, 0, 7, 7, 0).getTime())).toBe(2);
    expect(reviewAskDue({ times: 1, at: night, done: false }, 9, new Date(2027, 0, 7, 7, 0).getTime())).toBe(true);
    expect(reviewAskDue({ times: 1, at: night, done: false }, 9, new Date(2027, 0, 6, 23, 30).getTime())).toBe(false);
  });
  it("never asks again once they went to write one", () => {
    expect(reviewAskDue({ times: 1, at: T, done: true }, 9, T + 90 * DAY)).toBe(false);
  });
});
