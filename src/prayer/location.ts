import { requireOptionalNativeModule } from "expo";

import { usePrayer } from "@/state/prayer";

import type { Place } from "./times";

const UNNAMED = "Your location";

/*
  Where the phone is, for prayer times: asked once, when the learner taps
  "Use my location", and only while the app is open. Looked up again quietly
  when the app opens (refreshPlace), since a place kept from weeks ago gave
  the wrong town (owner, 17 Dec), and to about a street, as at a few
  kilometres the name was often the next town's. Only the coordinates,
  rounded to a kilometre, and the town's name are kept.

  expo-location is native and arrives in build 15: on an older build (an
  update lands on builds 12 to 14 too) this reports unavailable instead of
  crashing, and the caller offers nothing.
*/
export function canLocate(): boolean {
  return !!requireOptionalNativeModule("ExpoLocation");
}

export type LocateResult = { place: Place } | { error: "unavailable" | "denied" | "failed" };

export async function locate(ask = true): Promise<LocateResult> {
  if (!canLocate()) return { error: "unavailable" };
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Location = require("expo-location") as typeof import("expo-location");
  try {
    const perm = await (ask ? Location.requestForegroundPermissionsAsync() : Location.getForegroundPermissionsAsync());
    if (perm.status !== "granted") return { error: "denied" };
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000, requiredAccuracy: 1000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    const { latitude: lat, longitude: lng } = pos.coords;
    let name = UNNAMED;
    let country: string | undefined;
    try {
      const [g] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (g) {
        name = g.city ?? g.subregion ?? g.region ?? name;
        country = g.isoCountryCode ?? undefined;
      }
    } catch {
      /* The name is a nicety; the times only need the coordinates. */
    }
    /* Two decimals, about a kilometre: plenty for prayer times, and no more precise than it needs to be. */
    return { place: { lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100, name, country } };
  } catch {
    return { error: "failed" };
  }
}

/* Degrees that make a different place: about 2 km. */
const MOVED = 0.02;
const CHECK_MS = 30 * 60_000;
/* After a look that found nothing, or no town's name (just landed, no signal yet): try again this soon, not half an hour on. */
const RETRY_MS = 60_000;
/* Degrees that can be another time zone: a flight, not a drive across town. */
const FAR = 3;
let checkedAt = 0;
/* On opening the app, for someone who already shares their place: never asks for anything. True when the phone is somewhere far from where it was. */
export async function refreshPlace(now = Date.now()): Promise<boolean> {
  const had = usePrayer.getState().place;
  if (!had || !canLocate() || now - checkedAt < CHECK_MS) return false;
  checkedAt = now;
  const r = await locate(false);
  if ("error" in r ? r.error === "failed" : r.place.name === UNNAMED) checkedAt = now - CHECK_MS + RETRY_MS;
  if (!("place" in r)) return false;
  const { place } = r;
  /* Offline there is no name: the old one stays unless the phone has really moved. */
  const moved = Math.abs(place.lat - had.lat) >= MOVED || Math.abs(place.lng - had.lng) >= MOVED;
  const named = place.name !== UNNAMED;
  if (!moved && (!named || place.name === had.name)) return false;
  usePrayer.getState().setPlace({ ...place, country: place.country ?? had.country });
  const east = Math.abs(place.lng - had.lng);
  return Math.abs(place.lat - had.lat) >= FAR || Math.min(east, 360 - east) >= FAR;
}
