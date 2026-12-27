import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform } from "react-native";

import { build, update } from "@/lib/errorReport";

/*
  The problem log (owner, 18 Dec: a friend's recitation froze and nothing
  said why). A short list of recent events kept on the phone: JavaScript
  errors, promises that failed with nobody listening, and each recitation
  session's start, stop, stalls and timings. It survives a force close.

  Nothing here is sent anywhere. The person can read it and share it from
  Settings, This phone, "Send a problem report". It holds no audio, no words
  recited, no place in the Quran beyond the surah number, no account and no
  device id.

  A recitation that is running keeps a small flag on disk, refreshed every few
  seconds. If the flag is still there at the next launch the app was closed
  or froze mid recitation, and that is logged with how far it had got.
*/

const LOG_KEY = "durus:problem-log";
const RUN_KEY = "durus:recite-running";
const MAX = 120;

type Value = string | number | boolean;
export type ProblemEvent = { t: number; k: string; d?: Record<string, Value> };
export type Running = { start: number; beat: number; surah: number; mode: string; app: string; rtf?: number; behind?: number };

let events: ProblemEvent[] = [];
let loaded: Promise<void> | null = null;
let writing: Promise<void> = Promise.resolve();
let dirty = false;
let running: Running | null = null;

/* Short, and with anything that looks like an email or a long number blanked. */
export function tidy(text: unknown, max = 200): string {
  return String(text ?? "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/\d{7,}/g, "[number]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function load(): Promise<void> {
  loaded ??= (async () => {
    try {
      const kept = JSON.parse((await AsyncStorage.getItem(LOG_KEY)) ?? "[]") as ProblemEvent[];
      if (Array.isArray(kept)) events = [...kept, ...events].slice(-MAX);
    } catch {
      /* A log that cannot be read starts again. */
    }
  })();
  return loaded;
}

/* One write at a time, always of the newest list, started at once (a freeze gives no second chance). */
function persist() {
  dirty = true;
  writing = writing.then(async () => {
    if (!dirty) return;
    await load();
    dirty = false;
    await AsyncStorage.setItem(LOG_KEY, JSON.stringify(events)).catch(() => {});
  });
}

/* Adds one event. Never throws. */
export function note(kind: string, data?: Record<string, Value | null | undefined>): void {
  try {
    const d: Record<string, Value> = {};
    for (const [k, v] of Object.entries(data ?? {})) {
      if (v === null || v === undefined) continue;
      d[k] = typeof v === "string" ? tidy(v) : typeof v === "number" ? Math.round(v * 100) / 100 : v;
    }
    events.push(Object.keys(d).length > 0 ? { t: Date.now(), k: tidy(kind, 40), d } : { t: Date.now(), k: tidy(kind, 40) });
    if (events.length > MAX) events = events.slice(-MAX);
    persist();
  } catch {
    /* Logging must never break anything. */
  }
}

export function noteError(err: unknown, where: string, fatal = false): void {
  const e = err instanceof Error ? err : new Error(typeof err === "string" ? err : "Unknown error");
  note(fatal ? "error:fatal" : "error", { where, name: e.name, message: e.message, at: tidy((e.stack ?? "").split("\n").slice(1, 3).join(" | "), 240) });
}

const saveRunning = () => {
  if (running) AsyncStorage.setItem(RUN_KEY, JSON.stringify(running)).catch(() => {});
};

/* A recitation has the microphone: the flag goes down, and is refreshed by sessionBeat. */
export function sessionStarted(surah: number, mode: string): void {
  const now = Date.now();
  running = { start: now, beat: now, surah, mode, app: AppState.currentState ?? "active" };
  saveRunning();
  note("recite:start", { surah, mode });
}

export function sessionBeat(rtf: number, behind: number): void {
  if (!running) return;
  running = { ...running, beat: Date.now(), rtf: Math.round(rtf * 100) / 100, behind };
  saveRunning();
}

export function sessionEnded(): void {
  running = null;
  AsyncStorage.removeItem(RUN_KEY).catch(() => {});
}

/* What a flag left from the last run means, as an event; null when there is none. */
export function uncleanExit(flag: Running | null, now: number): ProblemEvent | null {
  if (!flag || typeof flag.start !== "number") return null;
  return {
    t: now,
    k: "recite:unclean-exit",
    d: {
      /* In front when last seen: a likely freeze. In the background: more likely closed by the person or by iOS. */
      likely: flag.app === "background" ? "closed in the background while reciting" : "freeze or force close while reciting",
      surah: flag.surah,
      mode: tidy(flag.mode, 20),
      ranS: Math.max(0, Math.round((flag.beat - flag.start) / 1000)),
      agoS: Math.max(0, Math.round((now - flag.beat) / 1000)),
      app: tidy(flag.app, 20),
      ...(typeof flag.rtf === "number" ? { rtf: flag.rtf } : {}),
      ...(typeof flag.behind === "number" ? { behind: flag.behind } : {}),
    },
  };
}

async function checkLastRun(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(RUN_KEY);
    if (!raw) return;
    /* A session started since launch owns the flag now. */
    if (running) return;
    await AsyncStorage.removeItem(RUN_KEY);
    const e = uncleanExit(JSON.parse(raw) as Running, Date.now());
    if (!e) return;
    await load();
    events = [...events, e].slice(-MAX);
    persist();
  } catch {
    /* Nothing to say about the last run. */
  }
}

type Tracker = { enablePromiseRejectionTracker?: (o: { allRejections: boolean; onUnhandled: (id: number, e: unknown) => void; onHandled: (id: number) => void }) => void };

/* Once, at launch: reads the kept log, notes an unclean exit, and listens for errors. Sends nothing. */
let installed = false;
export function installProblemLog(): void {
  if (installed) return;
  installed = true;
  try {
    void load().then(checkLastRun);
    const EU = (globalThis as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } }).ErrorUtils;
    if (EU) {
      const previous = EU.getGlobalHandler();
      EU.setGlobalHandler((e, fatal) => {
        noteError(e, "global", !!fatal);
        previous(e, fatal);
      });
    }
    /* React Native only watches for these while developing; in a release nothing did. */
    if (!(typeof __DEV__ !== "undefined" && __DEV__)) {
      (globalThis as { HermesInternal?: Tracker }).HermesInternal?.enablePromiseRejectionTracker?.({
        allRejections: true,
        onUnhandled: (_id, e) => noteError(e, "promise"),
        onHandled: () => {},
      });
    }
    AppState.addEventListener("change", (s) => {
      if (!running) return;
      running = { ...running, app: s };
      saveRunning();
      note("recite:app", { state: s });
    });
  } catch {
    /* The log is a help, never a requirement. */
  }
}

const two = (n: number) => String(n).padStart(2, "0");
const stamp = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
};

export function formatReport(list: ProblemEvent[], now: number, head: string): string {
  const lines = list.map((e) => `${stamp(e.t)}  ${e.k}${e.d ? `  ${Object.entries(e.d).map(([k, v]) => `${k}=${v}`).join("  ")}` : ""}`);
  return [`Durus problem report`, head, `Made ${stamp(now)}`, "", ...(lines.length > 0 ? lines : ["Nothing logged."])].join("\n");
}

/* The log as text, for the share sheet. */
export async function problemReport(): Promise<string> {
  await load();
  return formatReport(events, Date.now(), `Build ${build()}, update ${update()}, ${Platform.OS} ${String(Platform.Version)}`);
}

/* For tests. */
export function resetProblemLog(): void {
  events = [];
  loaded = null;
  writing = Promise.resolve();
  dirty = false;
  running = null;
  installed = false;
}
export const problemEvents = () => events;
export const settled = () => writing;
