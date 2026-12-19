import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { usePrayer } from "@/state/prayer";

import { WidgetsIntro, useWidgetsIntro } from "./WidgetsIntro";

/*
  The widgets announcement (owner, 19 Dec). Preview only: nothing opens it
  but the owner's link in Settings.
*/

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

beforeEach(async () => {
  jest.useFakeTimers();
  await act(async () => {
    useWidgetsIntro.setState({ open: false });
    usePrayer.setState({ place: null, widgetLook: null, widgetStyle: null, widgetDesigns: null });
  });
});
afterEach(() => jest.useRealTimers());

it("shows nothing until it is opened, and never opens by itself", async () => {
  await render(<WidgetsIntro />);
  await act(async () => jest.advanceTimersByTime(60_000));
  expect(screen.queryByText("How to add one")).toBeNull();
});

it("walks its pages by itself and stops at the steps", async () => {
  await render(<WidgetsIntro />);
  await act(async () => useWidgetsIntro.getState().show());
  expect(screen.getByText("Prayer times on your Home Screen")).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(4300));
  expect(screen.getByText("It wears the sky of the hour")).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(4300));
  expect(screen.getByText("Or build your own")).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(4300));
  expect(screen.getByText("There before you unlock")).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(4300));
  expect(screen.getByText("It takes ten seconds")).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(20_000));
  expect(screen.getByText("It takes ten seconds")).toBeTruthy();
});

it("holds the button back until every page has been seen, then closes from it", async () => {
  await act(async () => usePrayer.setState({ place: { name: "Leesburg", lat: 39.1, lng: -77.5, country: "US" } }));
  await render(<WidgetsIntro />);
  await act(async () => useWidgetsIntro.getState().show());
  expect(screen.getAllByText("LEESBURG").length).toBeGreaterThan(0);
  expect(screen.queryByLabelText("How to add one")).toBeNull();
  expect(screen.queryByLabelText("Got it")).toBeNull();
  for (let i = 0; i < 5; i++) await act(async () => jest.advanceTimersByTime(4300));
  expect(screen.getByText("Search for Durus and pick a size.")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Got it")));
  expect(useWidgetsIntro.getState().open).toBe(false);
});

it("keeps a chosen color for the widgets", async () => {
  await render(<WidgetsIntro />);
  await act(async () => useWidgetsIntro.getState().show());
  await act(async () => fireEvent.press(screen.getByLabelText("Go to page 2")));
  await act(async () => fireEvent.press(screen.getByLabelText("Lapis")));
  expect(usePrayer.getState().widgetLook).toBe("lapis");
  await act(async () => fireEvent.press(screen.getByLabelText("Sky of the hour")));
  expect(usePrayer.getState().widgetLook).toBeNull();
});
