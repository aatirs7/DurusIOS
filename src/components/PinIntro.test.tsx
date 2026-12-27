import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render, screen } from "@testing-library/react-native";

import { IntroFilms } from "@/components/intro/IntroFilms";
import { useIntroFilm } from "@/components/intro/core";
import { claimFullScreen, resetFullScreen } from "@/lib/fullScreen";

import { PinIntro, usePinIntro } from "./PinIntro";

/* The pin announcement comes by itself: once, from the second day, and never beside another full screen. */

let mockPath = "/home";
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, usePathname: () => mockPath }));
jest.mock("@/widgets/sync", () => ({ widgetsAvailable: () => true }));
jest.mock("@/components/intro/Home", () => ({ HomeFilm: () => null }));

const days = (n: number) => AsyncStorage.setItem("durus:rating", JSON.stringify({ days: Array.from({ length: n }, (_, i) => `2026-12-${String(10 + i)}`), askedAt: null }));

beforeEach(async () => {
  jest.useFakeTimers();
  mockPath = "/home";
  resetFullScreen();
  await AsyncStorage.clear();
  usePinIntro.setState({ open: false });
  useIntroFilm.setState({ film: null });
});
afterEach(() => jest.useRealTimers());

const wait = async () => {
  for (const ms of [2600, 1000]) {
    await act(async () => {
      jest.advanceTimersByTime(ms);
      for (let i = 0; i < 5; i++) await Promise.resolve();
    });
  }
};
const open = () => usePinIntro.getState().open;

it("does not come on the first day", async () => {
  await days(1);
  await render(<PinIntro />);
  await wait();
  expect(open()).toBe(false);
});

it("comes on the second day, and is remembered", async () => {
  await days(2);
  await render(<PinIntro />);
  await wait();
  expect(open()).toBe(true);
  expect(screen.getByText("Pin your place")).toBeTruthy();
  expect(await AsyncStorage.getItem("durus:pinIntro")).toBe("seen");
});

it("never comes again once seen", async () => {
  await days(5);
  await AsyncStorage.setItem("durus:pinIntro", "seen");
  await render(<PinIntro />);
  await wait();
  expect(open()).toBe(false);
});

it("waits when another full screen has this sitting, and off the main tabs", async () => {
  await days(3);
  claimFullScreen();
  await render(<PinIntro />);
  await wait();
  expect(open()).toBe(false);
  resetFullScreen();
  mockPath = "/surah/2";
  await render(<PinIntro />);
  await wait();
  expect(open()).toBe(false);
  expect(await AsyncStorage.getItem("durus:pinIntro")).toBeNull();
});

it("lets the widgets announcement go first", async () => {
  await days(3);
  await render(
    <>
      <IntroFilms />
      <PinIntro />
    </>,
  );
  await wait();
  expect(useIntroFilm.getState().film).toBe("home");
  expect(open()).toBe(false);
});
