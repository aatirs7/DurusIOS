import { act, fireEvent, render, screen } from "@testing-library/react-native";

import WidgetStudio from "@/app/widgets";
import { usePrayer } from "@/state/prayer";

/* The widget studio (owner, 19 Dec): every choice is kept and shown at once. */

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("expo-router", () => ({ useRouter: () => ({ canGoBack: () => false, back: jest.fn(), replace: jest.fn() }) }));

beforeEach(async () => {
  jest.useFakeTimers();
  await act(async () => usePrayer.setState({ place: { name: "Leesburg", lat: 39.1, lng: -77.5, country: "US" }, widgetLook: null, widgetStyle: null }));
});
afterEach(() => jest.useRealTimers());

it("paints the widget by hand and keeps it", async () => {
  await render(<WidgetStudio />);
  await act(async () => fireEvent.press(screen.getByLabelText("Sand background")));
  await act(async () => fireEvent.press(screen.getByLabelText("Rose accent")));
  expect(usePrayer.getState().widgetLook).toBe("custom");
  expect(usePrayer.getState().widgetStyle).toMatchObject({ paint: "sand", accent: "rose" });
  expect(screen.getByText("Your own colors")).toBeTruthy();
});

it("goes back to a ready made look, keeping the effects", async () => {
  await render(<WidgetStudio />);
  await act(async () => fireEvent.press(screen.getByLabelText("Plum background")));
  await act(async () => fireEvent.press(screen.getByText("Slant")));
  await act(async () => fireEvent.press(screen.getByLabelText("Sage")));
  expect(usePrayer.getState().widgetLook).toBe("sage");
  expect(usePrayer.getState().widgetStyle).toMatchObject({ blend: "slant" });
});

it("hides the city and the dots, shows Arabic names, and starts over", async () => {
  await render(<WidgetStudio />);
  expect(screen.getAllByText("LEESBURG").length).toBe(1);
  await act(async () => fireEvent(screen.getByLabelText("Your city"), "valueChange", false));
  expect(screen.queryByText("LEESBURG")).toBeNull();
  await act(async () => fireEvent(screen.getByLabelText("Prayer dots"), "valueChange", false));
  await act(async () => fireEvent(screen.getByLabelText("Prayer names in Arabic"), "valueChange", true));
  expect(usePrayer.getState().widgetStyle).toMatchObject({ hidePlace: true, hideDots: true, arabic: true });
  expect(screen.getAllByText("الفجر").length).toBeGreaterThan(0);
  await act(async () => fireEvent.press(screen.getByLabelText("Start over")));
  expect(usePrayer.getState().widgetStyle).toBeNull();
  expect(usePrayer.getState().widgetLook).toBeNull();
});
