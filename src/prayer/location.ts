import { requireOptionalNativeModule } from "expo";

import type { Place } from "./times";

/*
  Where the phone is, for prayer times: asked once, when the learner taps
  "Use my location", at reduced accuracy (a city is enough), and only while
  the app is open. Only the coordinates and the city's name are kept.

  expo-location is native and arrives in build 15: on an older build (an
  update lands on builds 12 to 14 too) this reports unavailable instead of
  crashing, and the caller offers nothing.
*/
export function canLocate(): boolean {
  return !!requireOptionalNativeModule("ExpoLocation");
}

export type LocateResult = { place: Place } | { error: "unavailable" | "denied" | "failed" };

export async function locate(): Promise<LocateResult> {
  if (!canLocate()) return { error: "unavailable" };
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Location = require("expo-location") as typeof import("expo-location");
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") return { error: "denied" };
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600_000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    const { latitude: lat, longitude: lng } = pos.coords;
    let name = "Your location";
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
