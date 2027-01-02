import { later, mustUpdate } from "./storeUpdate";

jest.mock("./wordAudio", () => ({ newBuild: () => false }));

/* Nobody is stopped unless the update is really there for them. */
const now = Date.parse("2027-01-10T12:00:00Z");
const out = { version: "1.0.1", currentVersionReleaseDate: "2027-01-08T12:00:00Z", minimumOsVersion: "15.1" };

it("knows a later version", () => {
  expect(later("1.0.1", "1.0.0")).toBe(true);
  expect(later("1.0.10", "1.0.9")).toBe(true);
  expect(later("1.1", "1.0.9")).toBe(true);
  for (const [a, b] of [["1.0.0", "1.0.0"], ["1.0.0", "1.0.1"], ["1.0", "1.0.0"], ["x", "1.0.0"]]) expect(later(a, b)).toBe(false);
});

it("asks when the App Store has had a newer one for a day", () => {
  expect(mustUpdate(out, "1.0.0", "18.2", now)).toBe(true);
});

it("lets everyone else in", () => {
  expect(mustUpdate(undefined, "1.0.0", "18.2", now)).toBe(false);
  expect(mustUpdate({}, "1.0.0", "18.2", now)).toBe(false);
  expect(mustUpdate(out, null, "18.2", now)).toBe(false);
  expect(mustUpdate(out, "1.0.1", "18.2", now)).toBe(false);
  expect(mustUpdate({ ...out, currentVersionReleaseDate: "2027-01-10T02:00:00Z" }, "1.0.0", "18.2", now)).toBe(false);
  expect(mustUpdate({ ...out, currentVersionReleaseDate: "soon" }, "1.0.0", "18.2", now)).toBe(false);
  expect(mustUpdate({ ...out, minimumOsVersion: "17.0" }, "1.0.0", "16.7.2", now)).toBe(false);
});
