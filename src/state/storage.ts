import { createJSONStorage } from "zustand/middleware";

import { safeStorage } from "./safeStorage";

/*
  Local persistence for preferences and session position only. Card data lives
  in SQLite; this is for the handful of values that are cheaper to read
  synchronously at boot than to query.

  Separate keys rather than one blob, so a corrupt value loses a single concern
  instead of everything.
*/
export const SCHEMA_VERSION = 1;

export const KEYS = {
  session: "durus:session",
} as const;

/* Guarded: never writes before it has read, and keeps a second copy (src/state/safeStorage.ts). */
export const jsonStorage = createJSONStorage(() => safeStorage);

/**
 * Marker every persisted store carries so the boot gate can wait for hydration
 * before deciding which route to show. Without it the app flashes onboarding at
 * users who finished it months ago.
 */
export type Hydratable = {
  _hydrated: boolean;
  /**
   * Must go through an action so zustand calls set() and notifies subscribers.
   * Assigning to the rehydrated state object directly does mutate it, but no
   * listener ever fires, so every component reading _hydrated stays false
   * forever and the app hangs on the splash screen.
   */
  markHydrated: () => void;
};

export const onRehydrate =
  <T extends Hydratable>() =>
  () =>
  (state?: T, error?: unknown) => {
    if (error) {
      // Reads retry and bad values fall back to the copy before this (safeStorage.ts),
      // so only a store's own migrate or merge can fail here. There is no state to mark.
      console.warn("[durus] rehydrate failed", error);
    }
    state?.markHydrated();
  };
