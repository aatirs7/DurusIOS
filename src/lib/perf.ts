/*
  A small probe for "this page takes seconds to open" (the owner, 13 Dec 2026).

  - markTap(name) is called the moment a button that opens a page is pressed.
  - The page calls useOpenTiming(name) and gets a line saying where the time
    went: tap to first render (the JS thread was busy, or the navigator was slow
    to mount the page), render to on screen (drawing it).
  - A watchdog notices when the JS thread freezes, so a long pause before the
    tap was even handled shows up too.

  Temporary: remove once Settings opens fast on the owner's phone.
*/
import { useEffect, useRef, useState } from "react";

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

const taps = new Map<string, number>();
export function markTap(name: string) {
  taps.set(name, now());
}

/* JS thread pauses: a 100 ms timer that fires late means the thread was busy. */
type Pause = { at: number; ms: number };
const pauses: Pause[] = [];
let watching = false;
export function startWatchdog() {
  if (watching) return;
  watching = true;
  let last = now();
  setInterval(() => {
    const t = now();
    const late = t - last - 100;
    last = t;
    if (late > 250) {
      pauses.push({ at: t, ms: Math.round(late) });
      if (pauses.length > 20) pauses.shift();
    }
  }, 100);
}

function longestSince(since: number): number {
  let m = 0;
  for (const p of pauses) if (p.at >= since && p.ms > m) m = p.ms;
  return m;
}

export function useOpenTiming(name: string): string | null {
  const tap = useRef(taps.get(name) ?? null);
  const rendered = useRef(now());
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    taps.delete(name);
    const t0 = tap.current;
    const r = rendered.current;
    /* Two frames after mount: the page has been handed to the screen. */
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const shown = now();
        const parts: string[] = [];
        if (t0 !== null) {
          parts.push(`Opened in ${Math.round(shown - t0)} ms`);
          parts.push(`tap to render ${Math.round(r - t0)} ms`);
        }
        parts.push(`render to screen ${Math.round(shown - r)} ms`);
        const pause = longestSince(now() - 60_000);
        parts.push(pause > 0 ? `longest freeze in the last minute ${pause} ms` : "no freezes in the last minute");
        setLine(parts.join(", ") + ".");
      }),
    );
  }, [name]);
  return line;
}
