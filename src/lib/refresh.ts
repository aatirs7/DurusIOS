import { Platform } from "react-native";

import { syncPrayerAlerts } from "@/prayer/usePrayerAlerts";
import { useBarakah } from "@/state/barakah";
import { usePrayer } from "@/state/prayer";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";
import { syncExtraWidgets, syncPrayerWidgets } from "@/widgets/sync";

import { nextBuild } from "./nextBuild";

/*
  Widgets and prayer alerts kept going without the app being opened (January
  build). iOS wakes Durus now and then, when it sees fit, and what is shown
  and what will sound is laid down afresh from there. The task has to be known
  before anything is drawn, so the root layout loads this file first.
*/
const TASK = "durus-refresh";
const HOURS = 6;

const stores = [usePrayer, useBarakah, usePrefs, useQuranStatus] as const;
/* Wait for what is kept on the phone, or nothing would be written from it. */
export async function loaded(mostMs = 8000): Promise<boolean> {
  const until = Date.now() + mostMs;
  while (stores.some((s) => !s.getState()._hydrated)) {
    if (Date.now() > until) return false;
    await new Promise((r) => setTimeout(r, 50));
  }
  return true;
}

export async function refreshAll(): Promise<boolean> {
  if (!(await loaded())) return false;
  await Promise.all([syncPrayerWidgets(), syncExtraWidgets(), syncPrayerAlerts()]);
  return true;
}

if (nextBuild() && Platform.OS !== "web") {
  try {
    /* eslint-disable @typescript-eslint/no-require-imports -- only where the build has them */
    const tasks = require("expo-task-manager") as typeof import("expo-task-manager");
    const background = require("expo-background-task") as typeof import("expo-background-task");
    /* eslint-enable @typescript-eslint/no-require-imports */
    tasks.defineTask(TASK, async () => {
      const ok = await refreshAll().catch(() => false);
      return ok ? background.BackgroundTaskResult.Success : background.BackgroundTaskResult.Failed;
    });
    void background.registerTaskAsync(TASK, { minimumInterval: HOURS * 60 }).catch(() => undefined);
  } catch {
    /* They are refreshed when the app is opened, as before. */
  }
}
