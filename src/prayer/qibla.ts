import { Coordinates, Qibla } from "adhan";

import type { Place } from "./times";

/*
  Which way the Kaaba is from a place, and how far to turn (owner, 1 Jan 2027).
  Degrees are clockwise from true north, along the shortest way over the earth.
*/

const KAABA = { lat: 21.4225, lng: 39.8262 };
/* The place is kept to about a kilometre, so this close its direction is a guess: look for the Kaaba itself. */
const HERE_KM = 15;

export const qiblaFrom = (p: Pick<Place, "lat" | "lng">): number => Qibla(new Coordinates(p.lat, p.lng));

export function kmToKaaba(p: Pick<Place, "lat" | "lng">): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((KAABA.lat - p.lat) * rad) / 2) ** 2 +
    Math.cos(p.lat * rad) * Math.cos(KAABA.lat * rad) * Math.sin(((KAABA.lng - p.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export const atKaaba = (p: Pick<Place, "lat" | "lng">): boolean => kmToKaaba(p) < HERE_KM;

/* The shorter way round, -180 to 180: above zero is to the right. */
export const shortWay = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

/* Lined up within 3 degrees, and it holds until 6, so a hand's small shake does not switch it on and off. */
export const linedUp = (turn: number, was: boolean): boolean => Math.abs(turn) <= (was ? 6 : 3);

const POINTS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
export const pointName = (deg: number): string => POINTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
