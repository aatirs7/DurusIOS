import { AWAY_MS, mayRestart } from "./updates";

const now = 1_000_000_000_000;
const p = { now, leftAt: now - AWAY_MS, path: "/home", playing: false };

it("uses an update on coming back after a while, from a page Durus opens on again", () => {
  expect(mayRestart(p)).toBe(true);
  expect(mayRestart({ ...p, path: "/surah/2" })).toBe(true);
});
it("never otherwise: just stepped out, listening, or in the middle of something", () => {
  expect(mayRestart({ ...p, leftAt: null })).toBe(false);
  expect(mayRestart({ ...p, leftAt: now - 60_000 })).toBe(false);
  expect(mayRestart({ ...p, playing: true })).toBe(false);
  for (const path of ["/review", "/sign-in", "/onboarding", "/welcome", "/recite", "/"]) expect(mayRestart({ ...p, path })).toBe(false);
});
