import { useEffect, type RefObject } from "react";
import { AppState } from "react-native";

import { restartInto, smoothUpdates, updatesLib, waiting } from "@/lib/launchUpdate";
import { comesBack } from "@/lib/place";
import { getRecitation } from "@/lib/recitation";

/*
  Over-the-air updates while Durus is open. Starting from closed is
  src/lib/launchUpdate.ts, which holds the splash for one.

  An update is looked for on coming back, and fetched quietly. Nothing
  restarts while Durus is being used. One that is already here is used on
  coming back after a few minutes away, straight into the splash, and only
  from a page Durus opens on again (PlaceKeeper): never from a drill, a test
  or signing in, and never while a recitation plays.
*/
export const AWAY_MS = 5 * 60_000;
const LOOK_EVERY_MS = 60_000;

export function mayRestart(p: { now: number; leftAt: number | null; path: string; playing: boolean }): boolean {
  return p.leftAt !== null && p.now - p.leftAt >= AWAY_MS && !p.playing && comesBack(p.path);
}

/* Quiet on failure (offline, dev builds), so it can never block the app. */
async function pull() {
  try {
    const Updates = updatesLib();
    if (Updates && (await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    /* The next look will try again. */
  }
}

export function useLiveUpdates(at: RefObject<string>) {
  useEffect(() => {
    let looked = Date.now();
    let leftAt: number | null = null;
    const sub = AppState.addEventListener("change", (s) => {
      const now = Date.now();
      if (s === "background") leftAt = now;
      if (s !== "active") return;
      const U = updatesLib();
      const may = mayRestart({ now, leftAt, path: at.current ?? "", playing: getRecitation()?.playing === true });
      leftAt = null;
      if (U && may && smoothUpdates() && waiting(U.latestContext, U.updateId)) return void restartInto(U, U.latestContext);
      /* At most once a minute, so flicking between apps does not spam it. */
      if (now - looked > LOOK_EVERY_MS) {
        looked = now;
        void pull();
      }
    });
    return () => sub.remove();
  }, [at]);
}
