import { act, fireEvent, render, screen } from "@testing-library/react-native";

import WidgetStudio from "@/app/widgets";
import { usePrayer } from "@/state/prayer";

/* The widget studio (owner, 19 Dec): a design for each kind of widget, kept as it is made. */

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("expo-router", () => ({ useRouter: () => ({ canGoBack: () => false, back: jest.fn(), replace: jest.fn() }) }));

const designs = () => usePrayer.getState().widgetDesigns ?? null;

beforeEach(async () => {
  jest.useFakeTimers();
  await act(async () => usePrayer.setState({ place: { name: "Leesburg", lat: 39.1, lng: -77.5, country: "US" }, widgetLook: null, widgetStyle: null, widgetDesigns: null }));
});
afterEach(() => jest.useRealTimers());

it("paints the wide widget by hand and keeps it as that widget's own", async () => {
  await render(<WidgetStudio />);
  await act(async () => fireEvent.press(screen.getByLabelText("Sand background")));
  await act(async () => fireEvent.press(screen.getByLabelText("Rose accent")));
  expect(designs()).toEqual({ wide: { look: "custom", style: { paint: "sand", accent: "rose" } } });
  expect(screen.getByText("Your own colors")).toBeTruthy();
  /* The shared design, and so every other widget, is untouched. */
  expect(usePrayer.getState().widgetLook).toBeNull();
});

it("gives each kind of widget a design of its own", async () => {
  await render(<WidgetStudio />);
  await act(async () => fireEvent.press(screen.getByLabelText("Sage")));
  await act(async () => fireEvent.press(screen.getByText("Small")));
  await act(async () => fireEvent.press(screen.getByLabelText("Plum background")));
  await act(async () => fireEvent.press(screen.getByText("Slant")));
  await act(async () => fireEvent.press(screen.getByText("Sky")));
  await act(async () => fireEvent.press(screen.getByLabelText("Lapis")));
  expect(designs()).toEqual({
    wide: { look: "sage", style: null },
    small: { look: "custom", style: { paint: "plum", blend: "slant" } },
    sky: { look: "lapis", style: null },
  });
});

it("puts one design on every widget when asked", async () => {
  await render(<WidgetStudio />);
  await act(async () => fireEvent.press(screen.getByText("Small")));
  await act(async () => fireEvent.press(screen.getByLabelText("Rose")));
  await act(async () => fireEvent.press(screen.getByText("Wide")));
  await act(async () => fireEvent.press(screen.getByLabelText("Forest background")));
  await act(async () => fireEvent.press(screen.getByLabelText("Use this design on every widget")));
  expect(designs()).toBeNull();
  expect(usePrayer.getState().widgetLook).toBe("custom");
  expect(usePrayer.getState().widgetStyle).toMatchObject({ paint: "forest" });
});

it("hides the city and the dots, shows Arabic names, and starts over", async () => {
  await render(<WidgetStudio />);
  expect(screen.getAllByText("LEESBURG").length).toBe(1);
  await act(async () => fireEvent(screen.getByLabelText("Your city"), "valueChange", false));
  expect(screen.queryByText("LEESBURG")).toBeNull();
  await act(async () => fireEvent(screen.getByLabelText("Prayer dots"), "valueChange", false));
  await act(async () => fireEvent(screen.getByLabelText("Prayer names in Arabic"), "valueChange", true));
  expect(designs()?.wide?.style).toMatchObject({ hidePlace: true, hideDots: true, arabic: true });
  expect(screen.getAllByText("الفجر").length).toBeGreaterThan(0);
  await act(async () => fireEvent.press(screen.getByLabelText("Start over")));
  expect(designs()).toBeNull();
});

it("has the Lock Screen widgets, with what they can show and no colors", async () => {
  await render(<WidgetStudio />);
  await act(async () => fireEvent.press(screen.getByText("Lock Screen")));
  expect(screen.queryByText("Paint your own")).toBeNull();
  expect(screen.queryByText("LEESBURG")).toBeNull();
  await act(async () => fireEvent.press(screen.getByText("Your city")));
  expect(usePrayer.getState().widgetStyle).toMatchObject({ lockTop: "city" });
  expect(screen.getAllByText("Leesburg").length).toBeGreaterThan(0);
});
