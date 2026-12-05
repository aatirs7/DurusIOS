import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { useEffect, useState } from "react";

import migrations from "../../drizzle/migrations";
import { db, ready } from "./client.web";
import type { MigrationStatus } from "./migrate";

/*
  Web only (see client.web.ts): wait for the SQLite Worker to load before the
  first synchronous call, then migrate as the phone does.
*/
export type { MigrationStatus } from "./migrate";

export function useDurusMigrations(): MigrationStatus {
  const [status, setStatus] = useState<MigrationStatus>({ phase: "running" });
  useEffect(() => {
    let live = true;
    void ready
      .then(() => migrate(db, migrations))
      .then(
        () => live && setStatus({ phase: "ready" }),
        (e: unknown) => live && setStatus({ phase: "failed", error: e instanceof Error ? e : new Error(String(e)) }),
      );
    return () => {
      live = false;
    };
  }, []);
  return status;
}
