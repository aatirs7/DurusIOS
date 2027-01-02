import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

import { asrFor, methodFor, type AsrRule, type Method, type Place } from "@/prayer/times";
import { momentAt, placeholder, timeline } from "@/prayer/timeline";
import { dayKey } from "@/lib/time";
import { useBarakah } from "@/state/barakah";
import { WIDGET_LOOKS } from "@/theme/tokens";
import { usePrayer } from "@/state/prayer";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";
import { nextBuild } from "@/lib/nextBuild";

import { dayNumber, hadithTimeline } from "./hadith";
import { ayahTimeline, mapTimeline } from "./quran";
import { dailyAyahLayout, dailyHadithLayout, memorizationMapLayout, nextPrayerActivity, prayerSkyLayout, prayerTimesLayout, type PrayerProps } from "./layouts";
import { marksFor, widgetTaps } from "./marks";
import { withFallbackColours } from "./splice";
import { byFamily, CUSTOM, designFor, hadithDress, styled } from "./style";

/*
  Feeds the prayer widgets and the Live Activity (owner, 14 Dec).

  The widget extension cannot work anything out itself: it shows timeline
  entries the app hands it. So on every launch and every return to the app,
  this writes one entry for now and one for each prayer time over the next
  five days, each a complete picture of that moment (which prayer has
  begun, which is next, when, and the hour's sky). The countdowns tick on
  their own between entries.

  expo-widgets is native and arrives in build 15. An update lands on builds
  12 to 14 too, so nothing here touches it unless its native module is
  present: there, every call is a quiet no-op.
*/

type WidgetsModule = typeof import("expo-widgets");

let mod: WidgetsModule | null | undefined;
function widgets(): WidgetsModule | null {
  if (mod !== undefined) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native module is in this build
    mod = requireOptionalNativeModule("ExpoWidgets") ? (require("expo-widgets") as WidgetsModule) : null;
  } catch {
    mod = null;
  }
  return mod;
}

export function widgetsAvailable(): boolean {
  return widgets() !== null;
}

type Handles = {
  times: InstanceType<WidgetsModule["Widget"]>;
  sky: InstanceType<WidgetsModule["Widget"]>;
  live: InstanceType<WidgetsModule["LiveActivityFactory"]>;
};
let handles: Handles | null = null;
function made(): Handles | null {
  if (handles) return handles;
  const w = widgets();
  if (!w) return null;
  try {
    /* The names match app.json's expo-widgets plugin entries. The layouts are strings by now (see layouts.tsx). */
    handles = {
      times: w.createWidget("PrayerTimes", withFallbackColours(prayerTimesLayout as unknown as string) as never),
      sky: w.createWidget("PrayerSky", withFallbackColours(prayerSkyLayout as unknown as string) as never),
      live: w.createLiveActivity("NextPrayer", nextPrayerActivity as never),
    };
  } catch {
    handles = null;
  }
  return handles;
}

export function prayerSettings(): { place: Place; method: Method; asr: AsrRule } | null {
  const st = usePrayer.getState();
  if (!st.place) return null;
  return { place: st.place, method: st.method ?? methodFor(st.place.country), asr: st.asr ?? asrFor(st.place.country) };
}

/* The look chosen in the app (a set of colours, or "custom"), or nothing for the sky of the hour. */
function widgetPick(): string | null {
  const k = usePrayer.getState().widgetLook ?? null;
  return k && (k === CUSTOM || WIDGET_LOOKS[k]) ? k : null;
}

function zone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
  } catch {
    return "UTC";
  }
}

/*
  Prayer dots tapped on the widget since the app last looked (marks.ts) go
  into the Barakah log first; only then are the entries written again, now
  carrying each day's marks, so nothing tapped there is lost.
*/
async function takeWidgetTaps(h: Handles): Promise<void> {
  try {
    const entries = (await h.times.getTimeline()) as { props?: Partial<PrayerProps> | null }[];
    const st = useBarakah.getState();
    const found = widgetTaps(
      entries.map((e) => ({ props: e.props ? { day: e.props.day, marks: e.props.marks, taps: e.props.taps } : null })),
      st.events,
    );
    if (found.length > 0) st.ingest(found);
  } catch {
    /* No timeline yet, or none readable: nothing to take. */
  }
}

let running: Promise<void> | null = null;
let again = false;

/*
  What was last written, as text. Every write makes iOS throw the widgets'
  drawings away and draw every entry again, and this runs on each return to
  the app and each change in the prayer or Barakah stores. So a write whose
  entries are the same as the last one is skipped (19 Dec). The entry for
  "now" is left out of the comparison by its date only: between two prayer
  times it shows the same thing whenever it was made. After half an hour
  the same entries are written again anyway, so a widget iOS has left on its
  placeholder is asked to draw again by opening the app.
*/
const REWRITE_AFTER_MS = 30 * 60_000;
let written: string | null = null;
let writtenAt = 0;

export function sameAsWritten(entries: { date: Date; props: unknown }[], now: number): boolean {
  const text = JSON.stringify(entries.map((e, i) => (i === 0 ? { props: e.props } : { at: e.date.getTime(), props: e.props })));
  if (text === written && now - writtenAt < REWRITE_AFTER_MS) return true;
  written = text;
  writtenAt = now;
  return false;
}

/* For tests, and after a failed write. */
export function forgetWritten(): void {
  written = null;
}

/*
  The daily hadith Lock Screen widget (owner, 18 Dec) is in the widget
  extension from the build after 20. Build 20 has no such widget, so there
  this does nothing at all: the build number is read from the binary, not
  from the update.
*/
const HADITH_FROM_BUILD = 21;

function nativeBuild(): number {
  try {
    const v = requireOptionalNativeModule<{ nativeBuildVersion?: string | null }>("ExpoApplication")?.nativeBuildVersion;
    const n = parseInt(v ?? "", 10);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function hadithWidgetAvailable(): boolean {
  /* Either sign of a build after 20: its number, or the rating prompt's module, which came in with it. */
  const newer = nativeBuild() >= HADITH_FROM_BUILD || !!requireOptionalNativeModule("ExpoStoreReview");
  return newer && widgets() !== null;
}

let hadith: InstanceType<WidgetsModule["Widget"]> | null = null;
let hadithDay: string | null = null;

/* Writes a month of days, once per day the app is opened. */
export function syncHadithWidget(now: number = Date.now()): void {
  try {
    if (!hadithWidgetAvailable()) return;
    /* The Home Screen card wears the colours chosen in the app, so a change there writes it again. */
    const mine = designFor("hadith", usePrayer.getState().widgetDesigns ?? null, widgetPick(), usePrayer.getState().widgetStyle ?? null);
    const dress = hadithDress(mine.look, mine.style);
    const day = `${dayNumber(new Date(now))}:${JSON.stringify(dress)}`;
    if (hadithDay === day) return;
    const w = widgets();
    if (!w) return;
    /* The name matches app.json's expo-widgets plugin entry. */
    hadith = hadith ?? w.createWidget("DailyHadith", withFallbackColours(dailyHadithLayout as unknown as string) as never);
    hadith.updateTimeline(hadithTimeline(now).map((e) => ({ date: e.date, props: { ...e.props, ...dress } })));
    hadithDay = day;
  } catch {
    /* A widget that cannot update keeps its last entries. */
  }
}

/* Brings the widgets and the Live Activity up to date. Safe to call often. */
export function syncPrayerWidgets(now?: number): Promise<void> {
  syncHadithWidget(now ?? Date.now());
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await syncOnce(now ?? Date.now());
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

async function syncOnce(now: number): Promise<void> {
  const h = made();
  if (!h) return;
  /* The Barakah log must be loaded, or the dots would be written blank over real marks. */
  if (!useBarakah.getState()._hydrated) return;
  await takeWidgetTaps(h);
  const s = prayerSettings();
  const events = useBarakah.getState().events;
  const tz = zone();
  const withMarks = (date: Date, props: PrayerProps): { date: Date; props: PrayerProps } => {
    const day = dayKey(date, tz);
    return { date, props: { ...props, day, marks: marksFor(events, day), taps: [0, 0, 0, 0, 0] } };
  };
  try {
    /* With no place set the card only asks for one; its one entry is made once a day. */
    const plain = s ? timeline(s.place, s.method, s.asr, now) : [{ date: new Date(now), props: { ...placeholder(now), prevAt: new Date(now).setHours(0, 0, 0, 0) } }];
    /* The colours chosen in the app ride along on every entry. */
    const pick = widgetPick();
    const style = usePrayer.getState().widgetStyle ?? null;
    const shared = plain.map((e) => ({ date: e.date, props: styled(e.props, pick, style) }));
    /* Each kind of widget's own design rides along, by the size it is drawn at. */
    const designs = usePrayer.getState().widgetDesigns ?? null;
    const timesBy = byFamily("times", designs);
    const skyBy = byFamily("sky", designs);
    const marked = shared.map((e) => withMarks(e.date, (timesBy ? { ...e.props, by: timesBy } : e.props) as PrayerProps));
    const entries = skyBy ? shared.map((e) => ({ date: e.date, props: { ...e.props, by: skyBy } })) : shared;
    /* Both widgets are written together, so the Prayer sky's design counts in what is compared. */
    if (!sameAsWritten([{ date: new Date(0), props: { first: marked[0]?.props, skyBy } }, ...marked], now)) {
      h.times.updateTimeline(marked);
      h.sky.updateTimeline(entries as never);
    }
  } catch {
    forgetWritten();
    /* A widget that cannot update keeps its last entries. */
  }
  await syncLive(now);
}

/*
  The Live Activity: the next prayer and a countdown, on the Lock Screen and
  in the Dynamic Island, while the learner has it on (Settings or Barakah).
  Started and moved on from inside the app; iOS keeps one for up to eight
  hours. Between visits its countdown runs on its own, and it moves to the
  following prayer the next time the app opens.
*/
async function syncLive(now: number): Promise<void> {
  const h = made();
  const s = prayerSettings();
  if (!h) return;
  const on = usePrayer.getState().live && s !== null;
  let running: ReturnType<Handles["live"]["getInstances"]> = [];
  try {
    running = h.live.getInstances();
  } catch {
    return;
  }
  try {
    if (!on || !s) {
      await Promise.all(running.map((a) => a.end("immediate")));
      return;
    }
    const props = styled(momentAt(s.place, s.method, s.asr, now), widgetPick(), usePrayer.getState().widgetStyle ?? null);
    if (running.length === 0) h.live.start(props, "durus://barakah");
    else {
      await running[0].update(props);
      await Promise.all(running.slice(1).map((a) => a.end("immediate")));
    }
  } catch {
    /* Live Activities turned off for Durus in iOS Settings, or not supported: nothing to show. */
  }
}

export function liveAvailable(): boolean {
  return made() !== null;
}

/* The widget studio, open to everyone with widgets (owner, 19 Dec: "let's launch widget studio and the announcement"). */
/*
  The ayah of the day and the memorization map, in the widget extension from
  the January build. Each is written when what it shows has changed.
*/
const extra: Partial<Record<"DailyAyah" | "MemorizationMap", { widget: InstanceType<WidgetsModule["Widget"]>; was: string }>> = {};

function write(kind: "DailyAyah" | "MemorizationMap", layout: unknown, entries: { date: Date; props: object }[]): void {
  const w = widgets();
  if (!w) return;
  const was = JSON.stringify(entries.map((e, i) => [i ? e.date.getTime() : 0, e.props]));
  const had = extra[kind];
  if (had?.was === was) return;
  const widget = had?.widget ?? w.createWidget(kind, withFallbackColours(layout as string) as never);
  widget.updateTimeline(entries as never);
  extra[kind] = { widget, was };
}

export function extraWidgetsAvailable(): boolean {
  return nextBuild() && Platform.OS === "ios" && widgets() !== null;
}

export async function syncExtraWidgets(now: number = Date.now()): Promise<void> {
  if (!extraWidgetsAvailable()) return;
  /* Each wears its own design from the widget studio, or the shared one. */
  const dressOf = (slot: "ayah" | "map") => {
    const st = usePrayer.getState();
    const d = designFor(slot, st.widgetDesigns ?? null, widgetPick(), st.widgetStyle ?? null);
    return hadithDress(d.look, d.style);
  };
  try {
    const dress = dressOf("map");
    if (useQuranStatus.getState()._hydrated) write("MemorizationMap", memorizationMapLayout, mapTimeline(now).map((e) => ({ date: e.date, props: { ...e.props, ...dress } })));
  } catch {
    /* It keeps its last entries. */
  }
  try {
    if (!usePrefs.getState()._hydrated) return;
    const entries = await ayahTimeline(now);
    /* Read after the wait, so a color picked meanwhile is the one written. */
    const dress = dressOf("ayah");
    write("DailyAyah", dailyAyahLayout, entries.map((e) => ({ date: e.date, props: { ...e.props, ...dress } })));
  } catch {
    /* It keeps its last entries. */
  }
}

export function studioOpen(): boolean {
  return widgetsAvailable();
}
