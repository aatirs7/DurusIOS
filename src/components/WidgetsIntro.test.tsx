import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { usePrayer } from "@/state/prayer";

import { DWELL_MS, WidgetsIntro, useWidgetsIntro } from "./WidgetsIntro";

/*
  The widgets announcement (owner, 19 Dec), redone: it never moves by
  itself, and Next only works once each step has played. Preview only:
  nothing opens it but the owner's link in Settings.
*/

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

const nextOn = () => screen.getByLabelText(/^(Next|Got it|Set up prayer times)$/).props.accessibilityState?.disabled !== true;
const pressNext = () => act(async () => fireEvent.press(screen.getByLabelText(/^(Next|Got it|Set up prayer times)$/)));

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
  expect(screen.queryByText("Prayer times on your Home Screen")).toBeNull();
});

it("never moves by itself, and a quick tap on Next does nothing", async () => {
  await render(<WidgetsIntro />);
  await act(async () => useWidgetsIntro.getState().show());
  expect(screen.getByText("Prayer times on your Home Screen")).toBeTruthy();
  expect(nextOn()).toBe(false);
  await pressNext();
  expect(screen.getByText("Prayer times on your Home Screen")).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(60_000));
  expect(screen.getByText("Prayer times on your Home Screen")).toBeTruthy();
  expect(nextOn()).toBe(true);
});

it("walks every step in order, each once it has played, and closes at the end", async () => {
  await act(async () => usePrayer.setState({ place: { name: "Leesburg", lat: 39.1, lng: -77.5, country: "US" } }));
  await render(<WidgetsIntro />);
  await act(async () => useWidgetsIntro.getState().show());
  const titles = ["Prayer times on your Home Screen", "What it tells you", "Small, wide or large", "Make it yours", "There before you unlock", "It takes ten seconds"];
  for (let i = 0; i < titles.length; i++) {
    expect(screen.getByText(titles[i])).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(DWELL_MS[i] - 100));
    expect(nextOn()).toBe(false);
    await act(async () => jest.advanceTimersByTime(200));
    expect(nextOn()).toBe(true);
    if (i === 3) expect(screen.getByText("Find it on Barakah: tap")).toBeTruthy();
    if (i < titles.length - 1) await pressNext();
  }
  expect(screen.getByText("Search for Durus and pick a size.")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Got it")));
  expect(useWidgetsIntro.getState().open).toBe(false);
});

it("goes back a step, and can be closed at any time", async () => {
  await render(<WidgetsIntro />);
  await act(async () => useWidgetsIntro.getState().show());
  await act(async () => jest.advanceTimersByTime(DWELL_MS[0]));
  await pressNext();
  expect(screen.getByText("What it tells you")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Back")));
  expect(screen.getByText("Prayer times on your Home Screen")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Not now")));
  expect(useWidgetsIntro.getState().open).toBe(false);
});
