import { drizzle } from "drizzle-orm/expo-sqlite";
import { deleteDatabaseAsync, openDatabaseAsync, openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { create } from "zustand";

import { fsReady } from "@/lib/fs";

import * as schema from "./schema";

/*
  Web only (the phone uses client.ts).

  expo-sqlite on web runs SQLite in one Worker per page, keeping the database
  in the browser's private file system (OPFS) through a pool of files it holds
  open with "sync access handles". Only one holder at a time is allowed, which
  shapes everything here:

  - A second tab cannot open the same files. A tab takes the "durus-db" lock
    (navigator.locks) before it touches SQLite and keeps it for the life of
    the page. A tab that finds it taken shows "Durus is open in another tab"
    (WebBootGate) and opens by itself once the other tab closes, or takes over
    when asked: the old tab then reloads into the waiting screen, which frees
    its files.
  - On a reload the old page's Worker can hold the files for a moment after
    the new page starts. A failed first open leaves expo-sqlite's Worker
    unusable, so before opening, a throwaway Worker tries the same files and
    lets go of them, with backoff, until they are free.
  - A sync open busy-waits on the Worker, and a Worker cannot start while the
    page is busy-waiting, so the database opens asynchronously, on start, and
    migrate.web.ts waits on `ready` before the first query.

  SQLite's sync calls need SharedArrayBuffer, so the page must be cross-origin
  isolated (COOP same-origin plus COEP). Without it, or without OPFS, the gate
  shows a plain "this browser is not supported" screen instead of hanging.
*/

export const DB_NAME = "durus.db";
const LOCK = "durus-db";
/* The folder expo-sqlite's AccessHandlePoolVFS keeps its files in. */
const POOL_DIR = "expo-sqlite";

export type DbGateState = "opening" | "elsewhere" | "unsupported" | "open";

export const useDbGate = create<{ state: DbGateState; takeOver: () => void }>(() => ({
  state: "opening",
  takeOver: () => {},
}));
const setGate = (state: DbGateState) => useDbGate.setState({ state });

function supported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.crossOriginIsolated === true &&
    typeof SharedArrayBuffer === "function" &&
    typeof navigator.storage?.getDirectory === "function"
  );
}

/* Held until the page goes away. */
const forever = () => new Promise<void>(() => {});

function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === "AbortError";
}

/*
  Resolves once this tab holds the lock. If another tab holds it, the gate
  says so, and this tab waits its turn (or steals it from the gate's button).
*/
function acquireLock(): Promise<void> {
  const locks = navigator.locks;
  /* Very old browsers: no way to coordinate tabs, so carry on. */
  if (!locks) return Promise.resolve();

  return new Promise<void>((resolve) => {
    type Way = "first" | "queue" | "steal";
    let held: Way | null = null;
    const queued = new AbortController();
    const grant = (way: Way) => () => {
      if (held) return forever();
      held = way;
      /* The waiting request is no longer wanted once the lock came another way. */
      if (way !== "queue") queued.abort();
      resolve();
      return forever();
    };
    /* Another tab took over: this tab's Worker still has the files open, and
       only ending the page lets go of them. It comes back to the waiting screen.
       A request that never held the lock (the waiting one, aborted above) is not a loss. */
    const lost = (way: Way) => (e: unknown) => {
      if (isAbort(e) && held === way) window.location.reload();
    };

    void locks
      .request(LOCK, { ifAvailable: true }, (lock) => {
        if (lock) return grant("first")();
        setGate("elsewhere");
        useDbGate.setState({
          takeOver: () => void locks.request(LOCK, { steal: true }, grant("steal")).catch(lost("steal")),
        });
        void locks.request(LOCK, { signal: queued.signal }, grant("queue")).catch(lost("queue"));
        return undefined;
      })
      .catch(lost("first"));
  });
}

const PROBE = `
onmessage = async () => {
  const held = [];
  let ok = true;
  try {
    const root = await navigator.storage.getDirectory();
    let dir = null;
    try { dir = await root.getDirectoryHandle(${JSON.stringify(POOL_DIR)}); } catch (e) { dir = null; }
    if (dir) {
      for await (const [, h] of dir.entries()) {
        if (h.kind === "file") held.push(await h.createSyncAccessHandle());
      }
    }
  } catch (e) {
    ok = false;
  }
  for (const a of held) { try { a.close(); } catch (e) {} }
  postMessage(ok);
};`;

/* One try: can every file in the pool be opened right now? */
function poolFree(): Promise<boolean> {
  return new Promise((resolve) => {
    let url: string | null = null;
    let w: Worker | null = null;
    const done = (ok: boolean) => {
      w?.terminate();
      if (url) URL.revokeObjectURL(url);
      resolve(ok);
    };
    try {
      url = URL.createObjectURL(new Blob([PROBE], { type: "text/javascript" }));
      w = new Worker(url);
      w.onmessage = (e: MessageEvent<boolean>) => done(e.data === true);
      w.onerror = () => done(true);
      w.postMessage(0);
    } catch {
      /* No way to look: let the real open try. */
      done(true);
    }
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* Waits, with backoff, for a reloaded page's old Worker to let go (about 15 s at most). */
async function waitForPool(): Promise<void> {
  let wait = 50;
  for (let spent = 0; spent < 15000; spent += wait, wait = Math.min(wait * 2, 1000)) {
    if (await poolFree()) return;
    await sleep(wait);
  }
}

let conn: SQLiteDatabase | null = null;

async function start(): Promise<void> {
  if (!supported()) {
    setGate("unsupported");
    return forever();
  }
  await acquireLock();
  setGate("opening");
  await waitForPool();
  /* The stored surahs and word meanings (src/lib/fs.web.ts) load alongside. */
  const [d] = await Promise.all([openDatabaseAsync(DB_NAME, { enableChangeListener: true }), fsReady]);
  conn ??= d;
  setGate("open");
}

/* Resolves once this tab owns the database and it is open. migrate.web.ts waits on it. */
export const ready: Promise<void> = typeof window === "undefined" ? forever() : start();

/*
  Clears what this browser keeps and starts again. The phone's reset deletes
  the file while the app keeps running; on the web the page reloads, so the
  next start opens a fresh file.
*/
export async function resetLocalData(): Promise<void> {
  try {
    await conn?.closeAsync();
    conn = null;
    await deleteDatabaseAsync(DB_NAME);
  } catch {
    /* The reload below starts over whatever is left. */
  }
  try {
    localStorage.clear();
  } catch {
    /* Nothing more to clear. */
  }
  window.location.reload();
}

function open(): SQLiteDatabase {
  if (!conn) {
    console.warn("[durus web] database used before it was ready", new Error().stack);
    conn = openDatabaseSync(DB_NAME, { enableChangeListener: true });
  }
  return conn;
}

let orm: ReturnType<typeof drizzle<typeof schema>> | null = null;
function client() {
  orm ??= drizzle(open(), { schema });
  return orm;
}

function lazy<T extends object>(get: () => T): T {
  return new Proxy({} as T, {
    get: (_, k) => {
      /* React Refresh looks over every export in development; that must not open the database. */
      if (!conn && (typeof k === "symbol" || k === "$$typeof" || k === "__esModule" || k === "then")) return undefined;
      const target = get();
      const v = Reflect.get(target, k, target);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}

export const sqlite: SQLiteDatabase = lazy(open);
export const db = lazy(client);

export type Db = typeof db;
