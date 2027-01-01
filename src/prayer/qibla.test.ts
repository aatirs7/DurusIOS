import { atKaaba, kmToKaaba, linedUp, pointName, qiblaFrom, shortWay } from "./qibla";

const CHICAGO = { lat: 41.88, lng: -87.63 };

it("points the way the published tables do", () => {
  /* Widely published Qibla directions, to the nearest degree or so. */
  expect(qiblaFrom(CHICAGO)).toBeCloseTo(48.6, 0);
  expect(Math.abs(qiblaFrom({ lat: 40.71, lng: -74.01 }) - 58.5)).toBeLessThan(1);
  expect(Math.abs(qiblaFrom({ lat: 51.51, lng: -0.13 }) - 119)).toBeLessThan(1);
  expect(Math.abs(qiblaFrom({ lat: -6.2, lng: 106.85 }) - 295.1)).toBeLessThan(1);
  expect(Math.abs(qiblaFrom({ lat: 25.2, lng: 55.27 }) - 258)).toBeLessThan(1);
});

it("turns the shorter way", () => {
  expect(shortWay(350)).toBe(-10);
  expect(shortWay(-350)).toBe(10);
  expect(shortWay(48 - 359)).toBe(49);
  expect(shortWay(720)).toBe(0);
});

it("holds once lined up", () => {
  expect(linedUp(4, false)).toBe(false);
  expect(linedUp(-3, false)).toBe(true);
  expect(linedUp(5, true)).toBe(true);
  expect(linedUp(-7, true)).toBe(false);
});

it("names the direction, and knows when it is in Makkah", () => {
  expect(pointName(48.6)).toBe("northeast");
  expect(pointName(359)).toBe("north");
  expect(atKaaba({ lat: 21.42, lng: 39.83 })).toBe(true);
  expect(atKaaba({ lat: 21.54, lng: 39.17 })).toBe(false);
  expect(Math.abs(kmToKaaba(CHICAGO) - 11250)).toBeLessThan(150);
});
