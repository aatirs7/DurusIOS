const mockAt = { lat: 38.9, lng: -77.04, city: "Washington" as string | null, iso: "US", granted: true, fail: false };
const mockAsk = jest.fn();
jest.mock("expo", () => ({ ...jest.requireActual("expo"), requireOptionalNativeModule: () => ({}) }));
jest.mock("expo-location", () => ({
  Accuracy: { Low: 2, Balanced: 3 },
  requestForegroundPermissionsAsync: async () => (mockAsk(), { status: mockAt.granted ? "granted" : "denied" }),
  getForegroundPermissionsAsync: async () => ({ status: mockAt.granted ? "granted" : "denied" }),
  getLastKnownPositionAsync: async () => null,
  getCurrentPositionAsync: async () => mockAt.fail ? Promise.reject(new Error("no fix")) : ({ coords: { latitude: mockAt.lat, longitude: mockAt.lng } }),
  reverseGeocodeAsync: async () => (mockAt.city ? [{ city: mockAt.city, isoCountryCode: mockAt.iso }] : Promise.reject(new Error("offline"))),
}));

import { usePrayer } from "@/state/prayer";

import { refreshPlace } from "./location";

const old = { lat: 38.84, lng: -77.43, name: "Centreville", country: "US" };
const HOUR = 3600_000;
let now = 1_000 * HOUR;
beforeEach(() => {
  now += HOUR;
  mockAsk.mockClear();
  Object.assign(mockAt, { lat: 38.9, lng: -77.04, city: "Washington", iso: "US", granted: true, fail: false });
  usePrayer.setState({ place: old });
});

it("takes up the new town on opening the app, without asking for anything", async () => {
  await refreshPlace(now);
  expect(usePrayer.getState().place).toMatchObject({ name: "Washington", lat: 38.9 });
  expect(mockAsk).not.toHaveBeenCalled();
});
it("puts the name right when the place is the same", async () => {
  Object.assign(mockAt, { lat: 38.84, lng: -77.43, city: "Chantilly" });
  await refreshPlace(now);
  expect(usePrayer.getState().place?.name).toBe("Chantilly");
});
it("keeps the old name offline when the phone has not moved", async () => {
  Object.assign(mockAt, { lat: 38.841, lng: -77.43, city: null });
  await refreshPlace(now);
  expect(usePrayer.getState().place).toBe(old);
});
it("does nothing with location off, or for someone who never shared a place", async () => {
  mockAt.granted = false;
  await refreshPlace(now);
  expect(usePrayer.getState().place).toBe(old);
  mockAt.granted = true;
  usePrayer.setState({ place: null });
  await refreshPlace(now + HOUR);
  expect(usePrayer.getState().place).toBeNull();
});
it("tries again a minute after a look that failed, as when just landed", async () => {
  mockAt.fail = true;
  expect(await refreshPlace(now)).toBe(false);
  mockAt.fail = false;
  await refreshPlace(now + 30_000);
  expect(usePrayer.getState().place).toBe(old);
  await refreshPlace(now + 61_000);
  expect(usePrayer.getState().place?.name).toBe("Washington");
});
it("takes the new country's own ways once there is signal to name it", async () => {
  Object.assign(mockAt, { lat: 25.2, lng: 55.27, city: null });
  expect(await refreshPlace(now)).toBe(true);
  expect(usePrayer.getState().place).toMatchObject({ lat: 25.2, country: "US" });
  Object.assign(mockAt, { city: "Dubai", iso: "AE" });
  expect(await refreshPlace(now + 61_000)).toBe(false);
  expect(usePrayer.getState().place).toMatchObject({ name: "Dubai", country: "AE" });
});
it("does not call a drive across town far", async () => {
  expect(await refreshPlace(now)).toBe(false);
  expect(usePrayer.getState().place?.name).toBe("Washington");
});
