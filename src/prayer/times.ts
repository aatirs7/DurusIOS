import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from "adhan";

/*
  Prayer times, worked out on the phone (adhan, MIT), for the Barakah tab and
  the widgets (owner, 14 Dec). Nothing leaves the phone: the place is a
  latitude and longitude kept in the prayer store.

  The method follows the country by default, the way most prayer apps do
  (ISNA in North America, Umm al-Qura in Saudi Arabia, Karachi in South Asia,
  and so on); anyone can change it, and the Asr reckoning, in Settings.
*/

export type Method = keyof typeof CalculationMethod;
export type AsrRule = "standard" | "hanafi";
export type Place = { lat: number; lng: number; name: string; country?: string };

export const PRAYER_NAMES = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const;
export type PrayerName = (typeof PRAYER_NAMES)[number];

export const METHODS: { value: Method; label: string }[] = [
  { value: "NorthAmerica", label: "ISNA (North America)" },
  { value: "MuslimWorldLeague", label: "Muslim World League" },
  { value: "UmmAlQura", label: "Umm al-Qura (Makkah)" },
  { value: "Egyptian", label: "Egyptian Authority" },
  { value: "Karachi", label: "Karachi" },
  { value: "MoonsightingCommittee", label: "Moonsighting Committee" },
  { value: "Dubai", label: "Dubai" },
  { value: "Kuwait", label: "Kuwait" },
  { value: "Qatar", label: "Qatar" },
  { value: "Singapore", label: "Singapore" },
  { value: "Turkey", label: "Diyanet (Turkey)" },
  { value: "Tehran", label: "Tehran" },
];

const BY_COUNTRY: Record<string, Method> = {
  US: "NorthAmerica", CA: "NorthAmerica",
  GB: "MoonsightingCommittee", IE: "MoonsightingCommittee",
  SA: "UmmAlQura", YE: "UmmAlQura",
  EG: "Egyptian", SD: "Egyptian", LY: "Egyptian", DZ: "Egyptian", MA: "Egyptian", TN: "Egyptian", SY: "Egyptian", LB: "Egyptian", IQ: "Egyptian", JO: "Egyptian", PS: "Egyptian",
  PK: "Karachi", IN: "Karachi", BD: "Karachi", AF: "Karachi", LK: "Karachi", NP: "Karachi",
  AE: "Dubai", OM: "Dubai", BH: "Dubai",
  KW: "Kuwait", QA: "Qatar",
  SG: "Singapore", MY: "Singapore", ID: "Singapore", BN: "Singapore",
  TR: "Turkey", IR: "Tehran",
};

/* The method most people in this country use; Muslim World League otherwise. */
export function methodFor(country?: string): Method {
  return (country && BY_COUNTRY[country.toUpperCase()]) || "MuslimWorldLeague";
}

/* The madhab many in this country follow for Asr: Hanafi across South Asia and Turkey. */
export function asrFor(country?: string): AsrRule {
  return country && ["PK", "IN", "BD", "AF", "TR"].includes(country.toUpperCase()) ? "hanafi" : "standard";
}

export type Day = {
  /* Fajr, Dhuhr, Asr, Maghrib, Isha, as epoch ms. */
  times: [number, number, number, number, number];
  sunrise: number;
};

/* One day's times at a place. `date` is any moment on that local day. */
export function dayAt(place: Place, method: Method, asr: AsrRule, date: Date): Day {
  const params = CalculationMethod[method]();
  params.madhab = asr === "hanafi" ? Madhab.Hanafi : Madhab.Shafi;
  /* Far north and south, where twilight never ends in summer, use the seventh-of-the-night rule. */
  if (Math.abs(place.lat) > 48) params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
  const p = new PrayerTimes(new Coordinates(place.lat, place.lng), date, params);
  return { times: [p.fajr.getTime(), p.dhuhr.getTime(), p.asr.getTime(), p.maghrib.getTime(), p.isha.getTime()], sunrise: p.sunrise.getTime() };
}

/* Where `now` falls: the prayer whose time has begun (-1 before Fajr) and the next one, which may be tomorrow's Fajr. */
export function standing(today: Day, tomorrow: Day, now: number, yesterdayIsha?: number): { current: number; next: number; nextAt: number; prevAt: number } {
  let current = -1;
  for (let i = 0; i < 5; i++) if (now >= today.times[i]) current = i;
  if (current === 4) return { current, next: 0, nextAt: tomorrow.times[0], prevAt: today.times[4] };
  const next = current + 1;
  /* Before Fajr, the last prayer begun was yesterday's Isha (about seven hours back if it was not given). */
  const prevAt = current >= 0 ? today.times[current] : (yesterdayIsha ?? today.times[0] - 7 * 3600_000);
  return { current, next, nextAt: today.times[next], prevAt };
}

/* A day key, so a new day's times are worked out once. */
export function localDayStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
}
