import AsyncStorage from "@react-native-async-storage/async-storage";

/*
  Usage counts (owner, 16 Dec: "which features matter?"). How many times each
  screen and a few features were opened today, kept on the phone, and sent
  once the day is over (durus-web app/api/v1/usage). Nothing else goes with
  it: no account, no device id, no search text, no ayahs. The server keeps
  only (day, name, count) summed over every phone. Off in Settings, This
  phone (the counts kept are dropped).
*/
/* Read when sending (Expo inlines it at build time either way). */
const api = () => process.env.EXPO_PUBLIC_DURUS_API ?? "";
const KEY = process.env.EXPO_PUBLIC_DURUS_KEY ?? "";
const STORE = "durus:usage";

type Day = { day: string; counts: Record<string, number> };

let today: Day | null = null;
let loading: Promise<void> | null = null;
let off = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function dayOf(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* "/surah/2" and "/adhkar/morning" become "screen:/surah/:n" and "screen:/adhkar/:id": a kind of page, never which one. */
export function screenName(path: string): string {
  const parts = path
    .toLowerCase()
    .split("/")
    .filter(Boolean)
    .map((p, i) => (i === 0 ? p : /^\d+$/.test(p) ? ":n" : ":id"));
  return `screen:/${parts.join("/")}`.slice(0, 60).replace(/[^a-z0-9:/._-]/g, "");
}

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (today) AsyncStorage.setItem(STORE, JSON.stringify(today)).catch(() => {});
  }, 2000);
}

async function send(d: Day): Promise<boolean> {
  const API = api();
  if (!API || Object.keys(d.counts).length === 0) return true;
  try {
    const res = await fetch(`${API.replace(/\/$/, "")}/api/v1/usage`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(KEY ? { "x-durus-key": KEY } : {}) },
      body: JSON.stringify(d),
    });
    /* A day the server will never take (too old, malformed) is dropped, not retried forever. */
    return res.ok || res.status === 400;
  } catch {
    return false;
  }
}

/* Load the kept day; a finished day is sent, then a new one begins. */
function load(now = Date.now()): Promise<void> {
  loading ??= (async () => {
    let kept: Day | null = null;
    try {
      kept = JSON.parse((await AsyncStorage.getItem(STORE)) ?? "null");
    } catch {
      kept = null;
    }
    const d = dayOf(now);
    if (kept && kept.day !== d && !off) {
      if (!(await send(kept))) {
        /* Kept for another try; today's counts start fresh meanwhile and the old day is tried again next launch. */
        today = { day: d, counts: {} };
        return;
      }
    }
    today = kept && kept.day === d ? kept : { day: d, counts: {} };
    await AsyncStorage.setItem(STORE, JSON.stringify(today)).catch(() => {});
  })().finally(() => {
    loading = null;
  });
  return loading;
}

export function setUsageOff(value: boolean): void {
  off = value;
  if (value) {
    today = null;
    AsyncStorage.removeItem(STORE).catch(() => {});
  }
}

/* Count one opening. Never throws, never waits. */
export function count(name: string, now = Date.now()): void {
  if (off) return;
  const go = () => {
    if (!today) return;
    if (today.day !== dayOf(now)) {
      void load(now).then(() => count(name, now));
      return;
    }
    today.counts[name] = (today.counts[name] ?? 0) + 1;
    save();
  };
  if (today) go();
  else void load(now).then(go);
}

/* At launch and on coming back to the front: a finished day goes out. */
export function flushUsage(now = Date.now()): Promise<void> {
  if (off) return Promise.resolve();
  if (today && today.day === dayOf(now)) return Promise.resolve();
  const finished = today;
  today = null;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  /* Counts still waiting for their save are written first, so the finished day goes out whole. */
  const write = finished ? AsyncStorage.setItem(STORE, JSON.stringify(finished)).catch(() => {}) : Promise.resolve();
  return write.then(() => load(now));
}
