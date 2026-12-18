import { SPEEDS, clockMs, marginMs, nextSpeed, speedLabel, speedOf } from "./listenSpeed";

/* The speed of a recitation: the choice, and the two sums that keep the clock and the recording apart. */

it("keeps only a speed on offer, and 1 for anything else", () => {
  expect(SPEEDS).toEqual([0.5, 0.75, 1, 1.25, 1.5]);
  expect(speedOf(undefined)).toBe(1);
  expect(speedOf(null)).toBe(1);
  expect(speedOf(2)).toBe(1);
  expect(speedOf("1.5")).toBe(1);
  expect(speedOf(0.75)).toBe(0.75);
});

it("goes round the speeds from 1 and back", () => {
  const seen: number[] = [];
  let at: number = speedOf(undefined);
  for (let i = 0; i < 5; i++) seen.push((at = nextSpeed(at)));
  expect(seen).toEqual([1.25, 1.5, 0.5, 0.75, 1]);
  /* A kept value no longer offered starts from 1. */
  expect(nextSpeed(3)).toBe(1.25);
});

it("names a speed shortly", () => {
  expect(SPEEDS.map(speedLabel)).toEqual(["0.5x", "0.75x", "1x", "1.25x", "1.5x"]);
});

it("a stretch of a recording lasts longer on the clock when slowed, shorter when faster", () => {
  expect(clockMs(900, 1)).toBe(900);
  expect(clockMs(900, 0.5)).toBe(1800);
  expect(clockMs(900, 1.5)).toBe(600);
  /* Never divided by nothing. */
  expect(clockMs(900, 0)).toBe(900);
});

it("a margin in the recording grows with a faster speed and never shrinks", () => {
  expect(marginMs(80, 1)).toBe(80);
  expect(marginMs(80, 1.5)).toBe(120);
  expect(marginMs(80, 1.25)).toBe(100);
  expect(marginMs(80, 0.5)).toBe(80);
});
