/* Where the mushaf page view was left, for the reader to go to on coming back (src/app/mushaf.tsx). */
let back: { surah: number; ayah: number } | null = null;

export function setMushafReturn(to: { surah: number; ayah: number }): void {
  back = to;
}

export function takeMushafReturn(): { surah: number; ayah: number } | null {
  const to = back;
  back = null;
  return to;
}
