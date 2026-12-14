import { fold, valueOn, type BarakahEvent } from "@/engine/barakah";

/*
  The five prayer dots on the medium and large prayer widget (owner, 14 Dec).

  They are the same marks as the dots on Barakah: one tap prayed late (half),
  two on time (full), three clear. Fajr's dot is the "Fajr on time" practice
  itself, the others are logged under their own ids (barakah.tsx PRAYERS).

  A tap on the widget runs in the widget extension, which cannot reach the
  app's log. It writes the new marks, and the moment of each tap, into the
  widget's own timeline entries for that day (expo-widgets, patched in
  patches/). When the app next opens it reads them back with widgetTaps and
  adds any tap newer than what the log already has, so the latest change wins
  wherever it was made.
*/

export const PRAYER_IDS = ["fajr", "prayer:dhuhr", "prayer:asr", "prayer:maghrib", "prayer:isha"];

/* What each timeline entry carries for the dots. */
export type DayMarks = {
  /* Local YYYY-MM-DD of the entry, the Barakah day the dots belong to. */
  day: string;
  /* Value per prayer, as in the log: 0, 0.5 (late) or 1. */
  marks: number[];
  /* When each prayer was last tapped on the widget, epoch ms, 0 for never. */
  taps: number[];
};

/* The day's marks from the log, for the entries the app writes. */
export function marksFor(events: BarakahEvent[], day: string): number[] {
  const values = fold(events);
  return PRAYER_IDS.map((id) => valueOn(values, day, id));
}

/* Taps found in the widget's timeline that the log does not have yet. */
export function widgetTaps(entries: { props?: Partial<DayMarks> | null }[], events: BarakahEvent[]): BarakahEvent[] {
  const latest = new Map<string, BarakahEvent>();
  for (const e of entries) {
    const p = e.props;
    if (!p || typeof p.day !== "string" || !Array.isArray(p.taps) || !Array.isArray(p.marks)) continue;
    PRAYER_IDS.forEach((id, i) => {
      const at = Number(p.taps?.[i]);
      const value = Number(p.marks?.[i]);
      if (!(at > 0) || !Number.isFinite(value)) return;
      const key = `${p.day}|${id}`;
      const had = latest.get(key);
      if (!had || at > had.at) latest.set(key, { at, day: p.day as string, practiceId: id, value: Math.max(0, Math.min(1, value)) });
    });
  }
  const out: BarakahEvent[] = [];
  for (const tap of latest.values()) {
    const known = events.some((e) => e.day === tap.day && e.practiceId === tap.practiceId && e.at >= tap.at);
    if (!known) out.push(tap);
  }
  return out.sort((a, b) => a.at - b.at);
}
