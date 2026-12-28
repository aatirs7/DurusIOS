import { useEffect, useSyncExternalStore, type RefObject } from "react";
import { AppState } from "react-native";

import { FETCH_MS, RESTART_MS, restartInto, tried, updatesLib, waiting } from "@/lib/launchUpdate";
import { comesBack } from "@/lib/place";
import { getRecitation } from "@/lib/recitation";

/*
  Over-the-air updates while Durus is open behind. Starting from closed is
  src/lib/launchUpdate.ts, which holds the splash for one.

  Many people never close Durus, so an update is used on coming back too
  (owner, 28 Dec: "apply no matter what ... start with the splash if there's an
  update"). One already here goes straight into the splash. Otherwise one is
  looked for at once, and if word of it comes while Durus has only just opened,
  the splash goes up, it is fetched behind it, and Durus starts again into it at
  the same place (PlaceKeeper). Word that comes later is only fetched, and used
  on the next return: nothing restarts under someone's finger.

  Only from a page Durus opens on again: never from a drill, a test or signing
  in, and never while a recitation plays. Those use it at the next return.
*/
/* A glance at another app is not leaving. */
export const AWAY_MS = 10_000;
/* How soon after coming back word of an update may still bring up the splash. */
export const SOON_MS = 2000;
const LOOK_EVERY_MS = 60_000;

export function mayRestart(p: { now: number; leftAt: number | null; path: string; playing: boolean }): boolean {
  return p.leftAt !== null && p.now - p.leftAt >= AWAY_MS && !p.playing && comesBack(p.path);
}

/* Whether the splash is up over Durus while an update arrives. */
let covered = false;
const heard = new Set<() => void>();
function cover(on: boolean) {
  if (covered === on) return;
  covered = on;
  for (const f of heard) f();
}
const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};
export const useUpdateSplash = () => useSyncExternalStore(listen, () => covered);

/* Looks for an update and fetches it, behind the splash while `still()` says so. Quiet on failure (offline, dev builds), so it can never block the app. */
async function pull(still: () => boolean) {
  const U = updatesLib();
  if (!U) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const word = await U.checkForUpdateAsync();
    if (!word.isAvailable) return;
    /* One that did not start before is not shown the splash for again. */
    const splash = !(await tried(word.manifest.id)) && still();
    let late = false;
    if (splash) {
      cover(true);
      timer = setTimeout(() => {
        late = true;
        cover(false);
      }, FETCH_MS);
    }
    const got = await U.fetchUpdateAsync();
    if (!splash || late || !got.isNew) return;
    clearTimeout(timer);
    /* The splash stays until the restart itself takes over, or did not come. */
    if (await restartInto(U, { ...U.latestContext, downloadedManifest: got.manifest })) await new Promise((r) => setTimeout(r, RESTART_MS));
  } catch {
    /* The next look will try again. */
  } finally {
    clearTimeout(timer);
    cover(false);
  }
}

export function useLiveUpdates(at: RefObject<string>) {
  useEffect(() => {
    let looked = Date.now();
    let leftAt: number | null = null;
    let looking = false;
    /* Counts the times Durus was left: a look from before does not act on a later return. */
    let visit = 0;
    const back = async (now: number, left: number | null) => {
      const U = updatesLib();
      if (!U) return;
      const mine = visit;
      const may = () => mine === visit && mayRestart({ now, leftAt: left, path: at.current ?? "", playing: getRecitation()?.playing === true });
      if (may() && waiting(U.latestContext, U.updateId) && (await restartInto(U, U.latestContext))) return;
      /* At most once a minute, so flicking between apps does not spam it. */
      if (looking || now - looked <= LOOK_EVERY_MS) return;
      looked = now;
      looking = true;
      await pull(() => may() && Date.now() - now <= SOON_MS);
      looking = false;
    };
    const sub = AppState.addEventListener("change", (s) => {
      const now = Date.now();
      if (s === "background") {
        leftAt = now;
        visit++;
      }
      if (s !== "active") return;
      const left = leftAt;
      leftAt = null;
      void back(now, left);
    });
    return () => sub.remove();
  }, [at]);
}
