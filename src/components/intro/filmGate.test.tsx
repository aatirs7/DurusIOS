import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render } from "@testing-library/react-native";

import { claimFullScreen, resetFullScreen } from "@/lib/fullScreen";

import { useIntroFilm } from "./core";
import { IntroFilms } from "./IntroFilms";

/*
  The widgets announcement comes by itself (owner, 19 Dec): once, from the
  second day Durus is opened, never on the first, and never in the same
  sitting as another full screen.
*/

let mockPath = "/home";
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, usePathname: () => mockPath }));
jest.mock("@/widgets/sync", () => ({ widgetsAvailable: () => true }));
jest.mock("./Home", () => ({ HomeFilm: () => null }));

const days = (n: number) => AsyncStorage.setItem("durus:rating", JSON.stringify({ days: Array.from({ length: n }, (_, i) => `2026-12-${String(10 + i)}`), askedAt: null }));

beforeEach(async () => {
  jest.useFakeTimers();
  mockPath = "/home";
  resetFullScreen();
  await AsyncStorage.clear();
  await act(async () => useIntroFilm.setState({ film: null }));
});
afterEach(() => jest.useRealTimers());

const wait = () => act(async () => {
  jest.advanceTimersByTime(3000);
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
});

it("does not come on the first day", async () => {
  await days(1);
  await render(<IntroFilms />);
  await wait();
  expect(useIntroFilm.getState().film).toBeNull();
});

it("comes once from the second day, and is remembered", async () => {
  await days(2);
  await render(<IntroFilms />);
  await wait();
  expect(useIntroFilm.getState().film).toBe("home");
  expect(await AsyncStorage.getItem("durus:widgetsFilm")).toBe("seen");
});

it("never comes again once seen", async () => {
  await days(5);
  await AsyncStorage.setItem("durus:widgetsFilm", "seen");
  await render(<IntroFilms />);
  await wait();
  expect(useIntroFilm.getState().film).toBeNull();
});

it("waits when another full screen has this sitting", async () => {
  await days(3);
  expect(claimFullScreen()).toBe(true);
  await render(<IntroFilms />);
  await wait();
  expect(useIntroFilm.getState().film).toBeNull();
});

it("waits off the main tabs", async () => {
  await days(3);
  mockPath = "/onboarding";
  await render(<IntroFilms />);
  await wait();
  expect(useIntroFilm.getState().film).toBeNull();
});
