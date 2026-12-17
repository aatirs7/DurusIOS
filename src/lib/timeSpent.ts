import { useFocusEffect } from "expo-router";
import { useCallback, useEffect } from "react";
import { AppState } from "react-native";

import { getRecitation } from "@/lib/recitation";
import { localToday } from "@/state/barakah";
import { useTimeSpent, type SpentOn } from "@/state/timeSpent";

/*
  Counts the time spent reciting, listening and reading, one at a time and in
  that order: listening with the page open is listening. Looked at every few
  seconds rather than from start to stop, so a phone that sleeps, or a screen
  left open, never adds hours: each look adds at most STEP, and a page
  nobody has moved for STILL stops counting as reading.
*/
export const LOOK_MS = 5000;
const STEP_MS = 10_000;
export const STILL_MS = 3 * 60_000;
/* Saved every so often, not at every look. */
const SAVE_S = 30;

let reciting = false;
export const setReciting = (on: boolean) => void (reciting = on);
/* Reading screens in front of the learner, and when the page last moved. */
let pages = 0;
let moved = 0;

const held: Record<SpentOn, number> = { read: 0, listen: 0, recite: 0 };
let last = 0;

export function doingNow(now: number, active: boolean): SpentOn | null {
  if (reciting) return "recite";
  if (getRecitation()?.playing) return "listen";
  return active && pages > 0 && now - moved < STILL_MS ? "read" : null;
}

export function look(now: number, active: boolean) {
  const kind = doingNow(now, active);
  if (kind && last) held[kind] += Math.min(STEP_MS, Math.max(0, now - last)) / 1000;
  last = now;
  if (held.read + held.listen + held.recite >= SAVE_S || !kind) save();
}

export function save() {
  for (const k of ["read", "listen", "recite"] as const) {
    const s = Math.round(held[k]);
    if (s < 1) continue;
    held[k] = 0;
    useTimeSpent.getState().add(localToday(), k, s);
  }
}

/* Once, at the root of the app. */
export function useTimeSpentClock() {
  useEffect(() => {
    last = Date.now();
    const id = setInterval(() => look(Date.now(), AppState.currentState === "active"), LOOK_MS);
    const sub = AppState.addEventListener("change", (s) => {
      look(Date.now(), true);
      if (s !== "active") save();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
}

/* A reading screen: `place` changes as the page moves. */
export function useReadingTime(place: number) {
  useFocusEffect(
    useCallback(() => {
      pages++;
      moved = Date.now();
      return () => void pages--;
    }, []),
  );
  useEffect(() => {
    moved = Date.now();
  }, [place]);
}
