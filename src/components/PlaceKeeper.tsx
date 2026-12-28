import { usePathname, useRouter, type Href } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { placeAt, savePlace, stepsTo, takePlace, type Place } from "@/lib/place";
import { usePrefs } from "@/state/prefs";

/*
  Opens Durus where it was left, and keeps note of where that is (the rules
  are in src/lib/place.ts). It goes there under the opening animation, so Home
  is not seen first. A launch that already leads somewhere (a widget, a tapped
  reminder) is left alone.
*/
/* Long enough for a tapped reminder to have opened its page (ReminderTaps). */
const SETTLE_MS = 250;
/* A page must hold this long to be come back to. */
const HOLD_MS = 1500;

export function PlaceKeeper() {
  const router = useRouter();
  const path = usePathname() ?? "/";
  const prefsReady = usePrefs((st) => st._hydrated);
  const at = useRef(path);
  at.current = path;
  const stored = useRef<Promise<Place | null> | null>(null);
  stored.current ??= takePlace();
  const looked = useRef(false);
  const steps = useRef<string[]>([]);
  /* The page the last step asked for. */
  const asked = useRef("");
  const place = useRef<Place | null>(null);
  const started = path !== "/" && prefsReady;

  useEffect(() => {
    if (!started) return;
    let on = true;
    const id = setTimeout(() => {
      void stored.current!.then((was) => {
        if (!on || looked.current) return;
        looked.current = true;
        if (at.current !== "/home") return;
        steps.current = stepsTo(was, usePrefs.getState().lastRead, Date.now(), usePrefs.getState().keepPlace === true);
        const next = steps.current.shift();
        if (!next) return;
        asked.current = next.split("?")[0];
        router.navigate(next as Href);
      });
    }, SETTLE_MS);
    return () => {
      on = false;
      clearTimeout(id);
    };
  }, [started, router]);

  useEffect(() => {
    if (path === "/") return;
    place.current = placeAt(path, place.current, Date.now());
    /* Each step waits for the one before it to be in place. Somewhere else came first: the rest are dropped. */
    if (path !== asked.current) steps.current = [];
    const next = steps.current.shift();
    if (next) {
      asked.current = next.split("?")[0];
      return void router.push(next as Href);
    }
    const id = setTimeout(() => savePlace(place.current), HOLD_MS);
    return () => clearTimeout(id);
  }, [path, router]);

  /* The hour counts from leaving, or from the last return. */
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (!looked.current || !place.current || (state !== "active" && state !== "background")) return;
      place.current = { ...place.current, at: Date.now() };
      savePlace(place.current);
    });
    return () => sub.remove();
  }, []);

  return null;
}
