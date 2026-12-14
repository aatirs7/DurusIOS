/*
  Empties every table in the local database in place, for account deletion.

  The database used to be closed and its file deleted, which meant the app had
  to restart itself to open a new one: a visible jolt, like an update landing
  mid use (the owner, 14 Dec 2026). Emptying the tables on the open connection
  leaves the app running, and boot's seed then fills the content back in.

  Takes a tiny connection shape rather than a driver, so the phone (expo-sqlite)
  and the tests (better-sqlite3) pass their own.

  Kept: drizzle's migration ledger, so the migrations are not run again over
  tables that already exist, and SQLite's own tables. sqlite_sequence is
  cleared so ids start again as they do on a new install.

  Foreign keys are switched off around the deletes, because a table emptied
  before the one that points at it would otherwise refuse, and the pragma
  cannot change inside a transaction. They are switched back on whatever
  happens.
*/

export type WipeConnection = {
  all: (sql: string) => { name: string }[];
  exec: (sql: string) => void;
};

export const MIGRATIONS_TABLE = "__drizzle_migrations";

export function userTables(conn: WipeConnection): string[] {
  return conn
    .all("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .map((r) => r.name)
    .filter((name) => !name.startsWith("sqlite_") && name !== MIGRATIONS_TABLE);
}

export function wipeAllTables(conn: WipeConnection): string[] {
  const tables = userTables(conn);
  const hasSequence = conn.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'").length > 0;
  conn.exec("PRAGMA foreign_keys = OFF");
  try {
    conn.exec("BEGIN");
    try {
      for (const t of tables) conn.exec(`DELETE FROM "${t.replace(/"/g, '""')}"`);
      if (hasSequence) conn.exec("DELETE FROM sqlite_sequence");
      conn.exec("COMMIT");
    } catch (e) {
      conn.exec("ROLLBACK");
      throw e;
    }
  } finally {
    conn.exec("PRAGMA foreign_keys = ON");
  }
  return tables;
}
