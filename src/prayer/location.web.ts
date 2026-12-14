import type { Place } from "./times";

/*
  Web only: the browser's own location, asked when the learner taps "Use my
  location", at low accuracy and once. The phone names the city with Apple's
  geocoder, which the web does not have; naming it here would mean sending the
  coordinates to another company, so the place is called "Your location".
  The times only need the coordinates.
*/
export function canLocate(): boolean {
  return typeof navigator !== "undefined" && "geolocation" in navigator && window.isSecureContext;
}

export type LocateResult = { place: Place } | { error: "unavailable" | "denied" | "failed" };

export function locate(): Promise<LocateResult> {
  if (!canLocate()) return Promise.resolve({ error: "unavailable" });
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        /* Two decimals, about a kilometre, as on the phone. */
        resolve({ place: { lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100, name: "Your location" } });
      },
      (err) => resolve({ error: err.code === err.PERMISSION_DENIED ? "denied" : "failed" }),
      { enableHighAccuracy: false, maximumAge: 6 * 3600_000, timeout: 20_000 },
    );
  });
}
