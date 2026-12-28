import { signBackDue } from "./signBack";

const T = new Date(2026, 11, 28, 12).getTime();
const D = 86_400_000;
const fresh = { times: 0, at: null, done: false };

it("asks only someone who had an account here", () => {
  expect(signBackDue(fresh, null, T)).toBe(false);
  expect(signBackDue(fresh, "active", T)).toBe(true);
  expect(signBackDue(fresh, "inactive", T)).toBe(true);
});
it("asks up to three times, two days apart; once if they may have signed out themselves", () => {
  expect(signBackDue({ times: 1, at: T, done: false }, "active", T + D)).toBe(false);
  expect(signBackDue({ times: 1, at: T, done: false }, "active", T + 2 * D)).toBe(true);
  expect(signBackDue({ times: 3, at: T, done: false }, "active", T + 9 * D)).toBe(false);
  expect(signBackDue({ times: 1, at: T, done: false }, "inactive", T + 9 * D)).toBe(false);
});
it("stops after signing out by hand, and in March", () => {
  expect(signBackDue({ ...fresh, done: true }, "active", T)).toBe(false);
  expect(signBackDue(fresh, "active", Date.UTC(2027, 2, 1))).toBe(false);
});
