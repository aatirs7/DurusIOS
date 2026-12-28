import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { Image } from "react-native";

import { usePrefs } from "@/state/prefs";
import { SPLASH_IMAGE_HEIGHT, SPLASH_IMAGE_WIDTH } from "@/theme/layout";
import { THEMES } from "@/theme/tokens";

/*
  A new update is used the moment Durus opens, behind the splash (owner, 28
  Dec: "if there's an ota pending why don't we just have the splash screen show
  longer so there's no visible flash").

  iOS looks for an update by itself at every start from closed, while the
  JavaScript is still loading. This only listens to how that is going: nothing
  new, and Durus opens; something new, and the splash stays until it is here,
  then Durus starts again into it under a picture of the same splash.

  Durus must still open with no connection, so both waits have an end. Past
  it Durus opens as it is, and the update is used at the next opening.
*/

/* Only on phones with the developer rows on until the owner has watched it work; then true. */
export const FOR_EVERYONE = false;
export const smoothUpdates = () => FOR_EVERYONE || usePrefs.getState().devTools;

/* From when Durus itself is ready: for word of an update, and for it to arrive. */
export const CHECK_MS = 1200;
export const FETCH_MS = 8000;
/* A restart that was asked for and did not come. */
const RESTART_MS = 4000;
/* The update last restarted into, so one that will not start is not tried at every opening. */
const TRIED = "durus:update-tried";

type Lib = typeof import("expo-updates");
export type Now = Pick<Lib["latestContext"], "isStartupProcedureRunning" | "isUpdateAvailable" | "isUpdatePending" | "isDownloading" | "isRestarting" | "downloadedManifest">;

export function updatesLib(): Lib | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Updates: Lib = require("expo-updates");
    return __DEV__ || !Updates.isEnabled ? null : Updates;
  } catch {
    return null;
  }
}

const idOf = (now: Now) => (now.downloadedManifest as { id?: string } | undefined)?.id ?? null;

/* An update that is here and is not the one running. A return to the built in app (no id) waits for a start from closed. */
export const waiting = (now: Now, running: string | null) => now.isUpdatePending && !now.isRestarting && idOf(now) !== null && idOf(now) !== running;

export function nextStep(now: Now, running: string | null): "open" | "check" | "fetch" | "restart" {
  if (now.isRestarting) return "open";
  if (waiting(now, running)) return "restart";
  if (now.isUpdatePending || !now.isStartupProcedureRunning) return "open";
  return now.isDownloading || now.isUpdateAvailable ? "fetch" : "check";
}

/* Starts Durus again into the update, under a picture of the splash. False: it did not, and Durus goes on as it is. */
export async function restartInto(U: Lib, now: Now): Promise<boolean> {
  try {
    const id = idOf(now);
    if (!id || (await AsyncStorage.getItem(TRIED)) === id) return false;
    await AsyncStorage.setItem(TRIED, id);
    const url = Image.resolveAssetSource(require("../../assets/brand/splash.png"))?.uri;
    await U.reloadAsync({
      reloadScreenOptions: {
        backgroundColor: THEMES.light.colors.paper,
        /* The size it has on the splash: the file itself is far larger. */
        image: url && /^(file|https?|data):/.test(url) ? { url, width: SPLASH_IMAGE_WIDTH, height: SPLASH_IMAGE_HEIGHT, scale: 1 } : undefined,
        spinner: { enabled: false },
        fade: true,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/*
  Whether Durus may open. `ready` is everything else being in place. Once true
  it stays true: nothing restarts after the splash has gone. `waited` is how
  long the splash was held for this, which its own hold is shortened by.
*/
export function useLaunchUpdate(ready: boolean): { open: boolean; waited: number } {
  const [open, setOpen] = useState(() => updatesLib() === null);
  const waited = useRef(0);
  const hydrated = usePrefs((st) => st._hydrated);

  useEffect(() => {
    if (open || !ready) return;
    const from = Date.now();
    let over = false;
    let restarting = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (over) return;
      over = true;
      waited.current = Date.now() - from;
      setOpen(true);
    };
    const by = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(finish, Math.max(0, from + ms - Date.now()));
    };
    const U = updatesLib();
    if (!U) return finish();
    if (!hydrated) by(CHECK_MS);
    else if (!smoothUpdates()) finish();
    const look = (now: Now) => {
      if (over || restarting || !hydrated) return;
      const step = nextStep(now, U.updateId);
      if (step === "open") return finish();
      if (step !== "restart") return by(step === "fetch" ? FETCH_MS : CHECK_MS);
      restarting = true;
      by(Date.now() - from + RESTART_MS);
      void restartInto(U, now).then((ok) => {
        if (!ok) finish();
      });
    };
    const sub = U.addUpdatesStateChangeListener((e) => look(e.context));
    look(U.latestContext);
    return () => {
      over = true;
      clearTimeout(timer);
      sub.remove();
    };
  }, [open, ready, hydrated]);

  return { open, waited: waited.current };
}
