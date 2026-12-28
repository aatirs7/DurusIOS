import { useEffect } from "react";
import { AppState } from "react-native";

import { getRecitation } from "@/lib/recitation";

/*
  Over-the-air updates, without a restart anyone sees (owner, 28 Dec: "I'm not
  keen on my users opening the app and getting a flash back to the splash").

  An update is looked for a moment after launch and on coming back, and
  fetched quietly. It is used the next time Durus starts from closed, which
  iOS brings about by itself every so often. Nothing restarts in front of the
  person, with one exception, for a phone where Durus is never closed: an
  update that has waited two days, on coming back after at least eight hours
  away. That looks like any morning's first opening, and Durus opens again
  where it was left (PlaceKeeper).
*/
export const WAITED_MS = 2 * 24 * 3600_000;
export const AWAY_MS = 8 * 3600_000;
const LOOK_EVERY_MS = 60_000;

export function mayRestart(now: number, readyAt: number | null, leftAt: number | null): boolean {
  return readyAt !== null && leftAt !== null && now - readyAt >= WAITED_MS && now - leftAt >= AWAY_MS;
}

/* When the update now waiting was fetched. */
let readyAt: number | null = null;

function lib(): typeof import("expo-updates") | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Updates: typeof import("expo-updates") = require("expo-updates");
    return __DEV__ || !Updates.isEnabled ? null : Updates;
  } catch {
    return null;
  }
}

/* Quiet on failure (offline, dev builds), so it can never block the app. */
async function pull() {
  try {
    const Updates = lib();
    if (!Updates || !(await Updates.checkForUpdateAsync()).isAvailable) return;
    if ((await Updates.fetchUpdateAsync()).isNew) readyAt ??= Date.now();
  } catch {
    /* The next look will try again. */
  }
}

export function useLiveUpdates() {
  useEffect(() => {
    /* A moment after launch, once the first screen has drawn. */
    const first = setTimeout(() => void pull(), 2500);
    let looked = Date.now();
    let leftAt: number | null = null;
    const sub = AppState.addEventListener("change", (s) => {
      const now = Date.now();
      if (s === "background") leftAt = now;
      if (s !== "active") return;
      if (mayRestart(now, readyAt, leftAt) && !getRecitation()?.playing) {
        void lib()
          ?.reloadAsync()
          .catch(() => undefined);
        return;
      }
      leftAt = null;
      /* At most once a minute, so flicking between apps does not spam it. */
      if (now - looked > LOOK_EVERY_MS) {
        looked = now;
        void pull();
      }
    });
    return () => {
      clearTimeout(first);
      sub.remove();
    };
  }, []);
}
