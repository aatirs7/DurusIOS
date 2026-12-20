import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { usePrayer } from "@/state/prayer";

import { useIntroFilm } from "./core";
import { HOME_DWELL } from "./Home";
import { IntroFilms } from "./IntroFilms";

/*
  The widgets announcement (owner, 19 Dec: the Home Screen take, made
  better). It opens on the word itself, never moves on by itself, wakes
  Next only once a beat has played, and fits a small phone. Preview only.
*/

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, usePathname: () => "/home" }));
/* An iPhone SE, the smallest screen it has to fit. */
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: () => ({ width: 375, height: 667, scale: 2, fontScale: 1 }) }));

const NEXT = /^(Next|Got it|Set up prayer times)$/;
const nextOn = () => screen.getByLabelText(NEXT).props.accessibilityState?.disabled !== true;
const pressNext = () => act(async () => fireEvent.press(screen.getByLabelText(NEXT)));
const TITLES = ["Widgets", "Your Home Screen, with Durus on it.", "Read it in a glance.", "Prayed? Tap its dot.", "Wide, small, or in Arabic.", "Make it yours.", "In the widget studio.", "Even when it is locked.", "Add yours."];

beforeEach(async () => {
  jest.useFakeTimers();
  await act(async () => {
    useIntroFilm.setState({ film: null });
    usePrayer.setState({ place: null, widgetLook: null, widgetStyle: null, widgetDesigns: null });
  });
});
afterEach(() => jest.useRealTimers());

it("shows nothing until it is opened", async () => {
  await render(<IntroFilms />);
  await act(async () => jest.advanceTimersByTime(60_000));
  expect(screen.queryByText("Widgets")).toBeNull();
});

it("opens on the word, and a quick tap on Next does nothing", async () => {
  await render(<IntroFilms />);
  await act(async () => useIntroFilm.getState().show("home"));
  expect(screen.getByText("Widgets")).toBeTruthy();
  expect(nextOn()).toBe(false);
  await pressNext();
  await act(async () => jest.advanceTimersByTime(60_000));
  expect(screen.queryByText(TITLES[1])).toBeNull();
  expect(nextOn()).toBe(true);
});

it("walks every beat once it has played, shows where the studio is, and closes at the end", async () => {
  await act(async () => usePrayer.setState({ place: { name: "Leesburg", lat: 39.1, lng: -77.5, country: "US" } }));
  await render(<IntroFilms />);
  await act(async () => useIntroFilm.getState().show("home"));
  expect(TITLES.length).toBe(HOME_DWELL.length);
  for (let i = 0; i < TITLES.length; i++) {
    expect(screen.getByText(TITLES[i])).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(HOME_DWELL[i] - 100));
    expect(nextOn()).toBe(false);
    await act(async () => jest.advanceTimersByTime(200));
    expect(nextOn()).toBe(true);
    if (i === 6) {
      expect(screen.getByText("Open Durus and go to Barakah.")).toBeTruthy();
      expect(screen.getByText("Tap Widgets.")).toBeTruthy();
      expect(screen.getByText(/^(Midday|Sunset|Ink)$/)).toBeTruthy();
    }
    if (i < TITLES.length - 1) await pressNext();
  }
  await act(async () => fireEvent.press(screen.getByLabelText("Got it")));
  expect(useIntroFilm.getState().film).toBeNull();
});

it("goes back mid-beat, and closes from Not now", async () => {
  await render(<IntroFilms />);
  await act(async () => useIntroFilm.getState().show("home"));
  for (let i = 0; i < 6; i++) {
    await act(async () => jest.advanceTimersByTime(HOME_DWELL[i]));
    await pressNext();
  }
  await act(async () => jest.advanceTimersByTime(3000));
  await act(async () => fireEvent.press(screen.getByLabelText("Back")));
  expect(screen.getByText(TITLES[5])).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Not now")));
  expect(useIntroFilm.getState().film).toBeNull();
});
