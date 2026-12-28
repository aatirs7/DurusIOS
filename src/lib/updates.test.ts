import { AWAY_MS, mayRestart, WAITED_MS } from "./updates";

it("never restarts in front of someone who has just come back", () => {
  const now = 1_000_000_000_000;
  expect(mayRestart(now, null, now - AWAY_MS)).toBe(false);
  expect(mayRestart(now, now - WAITED_MS, null)).toBe(false);
  expect(mayRestart(now, now - WAITED_MS, now - 3600_000)).toBe(false);
  expect(mayRestart(now, now - 3600_000, now - AWAY_MS)).toBe(false);
  expect(mayRestart(now, now - WAITED_MS, now - AWAY_MS)).toBe(true);
});
