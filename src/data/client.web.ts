import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseAsync, openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";

import * as schema from "./schema";

/*
  Web only (the web target is for laying out screens; the phone uses
  client.ts). expo-sqlite on web runs in one shared Worker, and a sync open
  busy-waits on it; a Worker cannot start while the page is busy-waiting, so
  client.ts's open at module load deadlocks in the browser ("Sync operation
  timeout"; checked 4 Dec 2026). Here the Worker is started without waiting,
  and the database opens on first use, by which time the Worker is running.
  In memory, so nothing is kept between page loads.
*/

export const DB_NAME = ":memory:";

let conn: SQLiteDatabase | null = null;

/* Opens the connection without blocking; resolves once SQLite is loaded. migrate.web.ts waits on it. */
export const ready: Promise<void> = openDatabaseAsync(DB_NAME, { enableChangeListener: true }).then((d) => {
  conn ??= d;
});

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
