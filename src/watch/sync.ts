import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { AppState, Platform } from "react-native";

import { localToday, useBarakah } from "@/state/barakah";
import { usePrayer } from "@/state/prayer";
import { usePrefs } from "@/state/prefs";
import { prayerSettings } from "@/widgets/sync";

import { parse, snapshot, takeCounts, type WatchCount } from "./payload";
import { useWatchStore } from "./store";

/*
  Keeps the Apple Watch app and the phone together: the reading place and the
  day's dhikr both ways, and a month of prayer times to the watch.

  The bridge (modules/durus-watch) is native and came in with the watch app.
  On Android and on older iPhone builds it is absent, and all of this does
  nothing.
*/
type Native = {
  isSupported(): boolean;
  getState(): { supported: boolean; activated: boolean; paired: boolean; installed: boolean };
  updateContext(json: string): boolean;
  send(json: string): boolean;
  addListener(event: "onMessage", take: (e: { json: string }) => void): { remove(): void };
};

function native(): Native | null {
  if (Platform.OS !== "ios") return null;
  try {
    const mod = requireOptionalNativeModule<Native>("DurusWatch");
    return mod?.isSupported() ? mod : null;
  } catch {
    return null;
  }
}

const stores = [useBarakah, usePrefs, usePrayer, useWatchStore] as const;
const loaded = () => stores.every((s) => s.getState()._hydrated);

const SOON_MS = 1200;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/* Starts the link. Returns what stops it. */
export function startWatch(): () => void {
  const link = native();
  if (!link) return () => undefined;

  /* Every id that came since the app opened, named back even if it is an old one sent again. */
  const named = new Set<string>();
  /* Added to the log, not yet seen in what is saved. */
  const unsaved = new Set<string>();
  let sent: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let again: "no" | "yes" | "force" = "no";
  let taking = false;
  let stopped = false;
  const ends: (() => void)[] = [];

  /*
    The watch drops a count once it is named back, so none is named before it
    is saved on the phone: closing the app in between would lose it.
  */
  async function saved(): Promise<boolean> {
    for (let k = 0; k < 5 && unsaved.size > 0; k++) {
      if (k > 0) await wait(200 * k);
      const raw = (await AsyncStorage.getItem("durus:barakah").catch(() => null)) ?? "";
      for (const id of unsaved) if (raw.includes(id)) unsaved.delete(id);
    }
    return unsaved.size === 0;
  }

  async function push(force = false): Promise<void> {
    clearTimeout(timer);
    if (running) {
      if (again !== "force") again = force ? "force" : "yes";
      return;
    }
    running = true;
    try {
      const st = link!.getState();
      /* Not started yet is fine: the bridge keeps the newest until it has. */
      if (st.activated && !st.installed) return;
      if (!(await saved()) || stopped) return;
      const now = Date.now();
      const state = JSON.stringify(
        snapshot({
          events: useBarakah.getState().events,
          today: localToday(),
          lastRead: usePrefs.getState().lastRead,
          readAt: useWatchStore.getState().readAt,
          prayer: prayerSettings(),
          named,
          now,
        }),
      );
      if (state === sent && !force) return;
      /* The system drops a state equal to the one before; `rev` makes each its own. */
      link!.updateContext(JSON.stringify({ ...(JSON.parse(state) as object), rev: now }));
      sent = state;
    } catch {
      /* Sent again with the next change or the next opening. */
    } finally {
      running = false;
      const next = again;
      again = "no";
      if (next !== "no" && !stopped) void push(next === "force");
    }
  }

  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void push(), SOON_MS);
  };

  function takeAll(items: WatchCount[]): void {
    const add = takeCounts(useBarakah.getState().events, items, Date.now());
    for (const e of add) unsaved.add(e.watch as string);
    for (const c of items) if (typeof c?.id === "string") named.add(c.id);
    useBarakah.getState().ingest(add);
    void push(true);
  }

  function take(json: string): void {
    const m = parse(json);
    if (!m) return;
    if (m.t === "counts") return takeAll(m.items);
    if (m.at <= useWatchStore.getState().readAt) return;
    taking = true;
    useWatchStore.setState({ readAt: Math.min(m.at, Date.now()) });
    usePrefs.getState().setLastRead({ surah: m.surah, ayah: m.ayah });
    taking = false;
    soon();
  }

  function begin(): void {
    ends.push(
      usePrefs.subscribe((now, was) => {
        if (now.lastRead === was.lastRead || (now.lastRead?.surah === was.lastRead?.surah && now.lastRead?.ayah === was.lastRead?.ayah)) return;
        if (!taking) useWatchStore.setState({ readAt: Date.now() });
        soon();
      }),
      useBarakah.subscribe((now, was) => {
        if (now.events !== was.events) soon();
      }),
      usePrayer.subscribe(soon),
    );
    /* At once, both on coming back (a new day) and on leaving (the last ayah read). */
    const app = AppState.addEventListener("change", () => void push());
    ends.push(() => app.remove());
    /* Listening hands over what came before, so it starts only once the stores can take it. */
    const sub = link!.addListener("onMessage", (e) => take(e.json));
    ends.push(() => sub.remove());
    void push();
  }

  if (loaded()) begin();
  else {
    const waiting = stores.map((s) =>
      s.subscribe(() => {
        if (!loaded() || stopped) return;
        waiting.splice(0).forEach((end) => end());
        begin();
      }),
    );
    ends.push(() => waiting.splice(0).forEach((end) => end()));
  }

  return () => {
    stopped = true;
    clearTimeout(timer);
    ends.forEach((end) => end());
  };
}
