import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { usePrayer } from "@/state/prayer";

import { CARRY_DWELL } from "./Carry";
import { useIntroFilm, type Film } from "./core";
import { HOME_DWELL } from "./Home";
import { IntroFilms } from "./IntroFilms";
import { STAGE_DWELL } from "./Stage";

/*
  The three takes on the widgets announcement (owner, 19 Dec). Each opens
  on the word itself, never moves on by itself, wakes Next only once a
  beat has played, and fits a small phone. Preview only.
*/

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
/* An iPhone SE, the smallest screen it has to fit. */
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: () => ({ width: 375, height: 667, scale: 2, fontScale: 1 }) }));

const NEXT = /^(Next|Got it|Set up prayer times)$/;
const nextOn = () => screen.getByLabelText(NEXT).props.accessibilityState?.disabled !== true;
const pressNext = () => act(async () => fireEvent.press(screen.getByLabelText(NEXT)));

const CASES: [Film, number[], string[]][] = [
  ["stage", STAGE_DWELL, ["Widgets", "The next prayer,", "It follows", "Tap.", "Small. Wide.", "Yours to", "Before you", "Ten seconds."]],
  ["carry", CARRY_DWELL, ["Widgets", "The next prayer, before you look for it.", "Prayed? Tap the dot.", "Three shapes. One purpose.", "Make it yours.", "On the Lock Screen too.", "Ten seconds to set up."]],
  ["home", HOME_DWELL, ["Widgets", "Your Home Screen, with Durus on it.", "Read it in a glance.", "Prayed? Tap its dot.", "Wide, small, or in Arabic.", "Make it yours.", "Even when it is locked.", "Add yours."]],
];

beforeEach(async () => {
  jest.useFakeTimers();
  await act(async () => {
    useIntroFilm.setState({ film: null });
    usePrayer.setState({ place: null, widgetLook: null, widgetStyle: null, widgetDesigns: null });
  });
});
afterEach(() => jest.useRealTimers());

it("shows nothing until one is opened", async () => {
  await render(<IntroFilms />);
  await act(async () => jest.advanceTimersByTime(60_000));
  expect(screen.queryByText("Widgets")).toBeNull();
});

describe.each(CASES)("%s", (film, dwell, titles) => {
  it("opens on the word, and a quick tap on Next does nothing", async () => {
    await render(<IntroFilms />);
    await act(async () => useIntroFilm.getState().show(film));
    expect(screen.getByText("Widgets")).toBeTruthy();
    expect(nextOn()).toBe(false);
    await pressNext();
    await act(async () => jest.advanceTimersByTime(60_000));
    expect(screen.getByText("Widgets")).toBeTruthy();
    expect(screen.queryByText(titles[1])).toBeNull();
    expect(nextOn()).toBe(true);
  });

  it("walks every beat once it has played, and closes at the end", async () => {
    await act(async () => usePrayer.setState({ place: { name: "Leesburg", lat: 39.1, lng: -77.5, country: "US" } }));
    await render(<IntroFilms />);
    await act(async () => useIntroFilm.getState().show(film));
    expect(titles.length).toBe(dwell.length);
    for (let i = 0; i < titles.length; i++) {
      expect(screen.getByText(titles[i])).toBeTruthy();
      await act(async () => jest.advanceTimersByTime(dwell[i] - 100));
      expect(nextOn()).toBe(false);
      await act(async () => jest.advanceTimersByTime(200));
      expect(nextOn()).toBe(true);
      if (i < titles.length - 1) await pressNext();
    }
    await act(async () => fireEvent.press(screen.getByLabelText("Got it")));
    expect(useIntroFilm.getState().film).toBeNull();
  });

  it("goes back mid-beat, and closes from Not now", async () => {
    await render(<IntroFilms />);
    await act(async () => useIntroFilm.getState().show(film));
    await act(async () => jest.advanceTimersByTime(dwell[0]));
    await pressNext();
    await act(async () => jest.advanceTimersByTime(dwell[1]));
    await pressNext();
    await act(async () => jest.advanceTimersByTime(700));
    await act(async () => fireEvent.press(screen.getByLabelText("Back")));
    expect(screen.getByText(titles[1])).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(10_000));
    await act(async () => fireEvent.press(screen.getByLabelText("Not now")));
    expect(useIntroFilm.getState().film).toBeNull();
  });
});
