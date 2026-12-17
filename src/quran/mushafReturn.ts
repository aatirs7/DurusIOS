/* Where the mushaf page view was left, for the reader to go to on coming back (src/app/mushaf.tsx). */
let back: { surah: number; ayah: number } | null = null;

/* The reader fades in again as the mushaf goes: this puts its text out of sight just before (a swipe back does not, and finds it showing). */
let dim: (() => void) | null = null;
export function onMushafLeave(f: (() => void) | null): void {
  dim = f;
}
export function leavingMushaf(): void {
  dim?.();
}

export function setMushafReturn(to: { surah: number; ayah: number }): void {
  back = to;
}

export function takeMushafReturn(): { surah: number; ayah: number } | null {
  const to = back;
  back = null;
  return to;
}
