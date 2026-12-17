const mockAt = { lat: 38.9, lng: -77.04, city: "Washington" as string | null, granted: true };
const mockAsk = jest.fn();
jest.mock("expo", () => ({ ...jest.requireActual("expo"), requireOptionalNativeModule: () => ({}) }));
jest.mock("expo-location", () => ({
  Accuracy: { Low: 2, Balanced: 3 },
  requestForegroundPermissionsAsync: async () => (mockAsk(), { status: mockAt.granted ? "granted" : "denied" }),
  getForegroundPermissionsAsync: async () => ({ status: mockAt.granted ? "granted" : "denied" }),
  getLastKnownPositionAsync: async () => null,
  getCurrentPositionAsync: async () => ({ coords: { latitude: mockAt.lat, longitude: mockAt.lng } }),
  reverseGeocodeAsync: async () => (mockAt.city ? [{ city: mockAt.city, isoCountryCode: "US" }] : Promise.reject(new Error("offline"))),
}));

import { usePrayer } from "@/state/prayer";

import { refreshPlace } from "./location";

const old = { lat: 38.84, lng: -77.43, name: "Centreville", country: "US" };
const HOUR = 3600_000;
let now = 1_000 * HOUR;
beforeEach(() => {
  now += HOUR;
  mockAsk.mockClear();
  Object.assign(mockAt, { lat: 38.9, lng: -77.04, city: "Washington", granted: true });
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
