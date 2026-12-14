import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";

import type { Db } from "../client";
import * as schema from "../schema";
import { seedContent } from "../seed";
import { ensureDeviceId, ensureLocalProfile } from "../session";
import { MIGRATIONS_TABLE, userTables, wipeAllTables, type WipeConnection } from "../wipe";

/*
  Account deletion empties the database in place. The real migrations, the
  real seed and a local profile, then the wipe: every table must come back
  empty except the migration ledger, and boot's own steps must then run again
  on the same connection as on a new install.
*/
function fresh() {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema }) as unknown as Db;
  migrate(drizzle(sqlite, { schema }), { migrationsFolder: path.join(__dirname, "..", "..", "..", "drizzle") });
  sqlite.pragma("foreign_keys = ON");
  const conn: WipeConnection = {
    all: (q) => sqlite.prepare(q).all() as { name: string }[],
    exec: (q) => void sqlite.exec(q),
  };
  return { sqlite, db, conn };
}

const count = (sqlite: Database.Database, t: string) =>
  (sqlite.prepare(`SELECT COUNT(*) AS n FROM "${t}"`).get() as { n: number }).n;

describe("wipeAllTables", () => {
  it("empties every table but the migration ledger, and boot runs again after", () => {
    const { sqlite, db, conn } = fresh();
    seedContent(db);
    ensureDeviceId(db);
    const before = ensureLocalProfile(db);
    expect(count(sqlite, "profiles")).toBe(1);
    const ledger = count(sqlite, MIGRATIONS_TABLE);
    expect(ledger).toBeGreaterThan(0);

    const wiped = wipeAllTables(conn);

    expect(wiped).not.toContain(MIGRATIONS_TABLE);
    expect(wiped.length).toBe(userTables(conn).length);
    for (const t of wiped) expect(count(sqlite, t)).toBe(0);
    expect(count(sqlite, MIGRATIONS_TABLE)).toBe(ledger);
    expect(sqlite.pragma("foreign_keys", { simple: true })).toBe(1);

    /* The same steps boot takes on a new install. */
    seedContent(db);
    ensureDeviceId(db);
    const after = ensureLocalProfile(db);
    expect(count(sqlite, "profiles")).toBe(1);
    expect(count(sqlite, "lessons")).toBeGreaterThan(0);
    expect(after).toBe(before);
    expect(sqlite.pragma("foreign_key_check")).toEqual([]);
  });
});
