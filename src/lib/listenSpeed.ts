/*
  How fast a recitation is played (a friend of the owner, 18 Dec: "being able
  to adjust the speed of listening to the recitations. Like .5 speed 1.5").
  The player keeps the pitch, so a slowed voice is slower, not lower.

  Where a sound is, is told in its own time (a word's times in the recording
  hold at any speed), so the word lit needs no change. What does change is
  everything counted on the clock: the place is asked ten times a second, and
  at 1.5 a tenth of a second on the clock is 150 ms of the recording.
*/
export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5] as const;
export type Speed = (typeof SPEEDS)[number];

/* The kept speed, or 1 for anything else (never chosen, or a value no longer offered). */
export function speedOf(kept: unknown): Speed {
  return (SPEEDS as readonly unknown[]).includes(kept) ? (kept as Speed) : 1;
}

/* One control goes round them: 1, 1.25, 1.5, 0.5, 0.75 and back to 1. */
export function nextSpeed(now: unknown): Speed {
  return SPEEDS[(SPEEDS.indexOf(speedOf(now)) + 1) % SPEEDS.length];
}

export const speedLabel = (speed: number): string => `${speed}x`;

/* How long a stretch of a recording lasts on the clock. */
export function clockMs(soundMs: number, speed: number): number {
  return soundMs / (speed > 0 ? speed : 1);
}

/*
  A margin measured in the recording (light a word 60 ms early, turn back 80 ms
  before the next ayah) that has to hold between two looks at the clock: when
  it plays faster each look covers more of the recording, so the margin grows
  with it. Slower than 1 it stays as it is, which is already enough.
*/
export function marginMs(ms: number, speed: number): number {
  return ms * Math.max(1, speed);
}
