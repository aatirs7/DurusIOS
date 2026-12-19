import { reviewAskDue } from "./rating";

/* The ask for a review: everyone once, again once after "Not now", never after going to write one. */
describe("reviewAskDue", () => {
  const T = 1_800_000_000_000;
  const DAY = 86_400_000;
  it("asks someone who has opened Durus on two days, and not on the first", () => {
    expect(reviewAskDue({ times: 0, at: null, done: false }, 1, T)).toBe(false);
    expect(reviewAskDue({ times: 0, at: null, done: false }, 2, T)).toBe(true);
  });
  it("comes back once, two weeks after Not now, and then stops", () => {
    expect(reviewAskDue({ times: 1, at: T, done: false }, 9, T + 13 * DAY)).toBe(false);
    expect(reviewAskDue({ times: 1, at: T, done: false }, 9, T + 14 * DAY)).toBe(true);
    expect(reviewAskDue({ times: 2, at: T, done: false }, 9, T + 90 * DAY)).toBe(false);
  });
  it("never asks again once they went to write one", () => {
    expect(reviewAskDue({ times: 1, at: T, done: true }, 9, T + 90 * DAY)).toBe(false);
  });
});
