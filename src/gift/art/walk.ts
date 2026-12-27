/*
  The sums of the walk to the castle, shared by the screen (Garden.tsx) and
  the preview script. `z` is how many times larger the castle looks than at
  the start.
*/
/* The ground is drawn again each time everything on it has grown this much (as a logarithm), so it is never seen worn large. */
export const FAR_LOG = Math.log(3);

/* How many times larger something at distance `d` looks by then, the castle being at 1; 0 once she has passed it. */
export function pace(d: number, z: number): number {
  "worklet";
  const left = d - (1 - 1 / z);
  return left > 0.012 ? 1 / left : 0;
}
