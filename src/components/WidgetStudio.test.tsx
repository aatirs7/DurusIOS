import { act, fireEvent, render, screen } from "@testing-library/react-native";

import WidgetStudio from "@/app/widgets";
import { usePrayer } from "@/state/prayer";

/* The widget studio (owner, 19 Dec): a design for each kind of widget, kept as it is made, on one screen with pages swiped sideways. */

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("expo-router", () => ({ useRouter: () => ({ canGoBack: () => false, back: jest.fn(), replace: jest.fn() }) }));

/* The January build, which has the ayah and map widgets. */
jest.mock("@/widgets/sync", () => ({ extraWidgetsAvailable: () => true, hadithWidgetAvailable: () => true }));

const designs = () => usePrayer.getState().widgetDesigns ?? null;
const press = async (label: string) => act(async () => fireEvent.press(screen.getByLabelText(label)));

beforeEach(async () => {
  /* Before dawn, so Fajr is next: at 10 in the morning Dhuhr is, and stays on show with the times off. */
  jest.useFakeTimers({ now: new Date("2026-12-28T07:00:00Z") });
  await act(async () => usePrayer.setState({ place: { name: "Leesburg", lat: 39.1, lng: -77.5, country: "US" }, widgetLook: null, widgetStyle: null, widgetDesigns: null }));
});
afterEach(() => jest.useRealTimers());

it("paints the wide widget by hand and keeps it as that widget's own", async () => {
  await render(<WidgetStudio />);
  await act(async () => fireEvent.press(screen.getByText("Your own")));
  await press("Sand background");
  await press("Rose accent");
  expect(designs()).toEqual({ wide: { look: "custom", style: { paint: "sand", accent: "rose" } } });
  expect(usePrayer.getState().widgetLook).toBeNull();
});

it("gives each kind of widget a design of its own", async () => {
  await render(<WidgetStudio />);
  await press("Sage");
  await press("Small");
  await act(async () => fireEvent.press(screen.getByText("Your own")));
  await press("Plum background");
  await act(async () => fireEvent.press(screen.getByText("Slant")));
  await press("Prayer sky");
  await press("Lapis");
  expect(designs()).toEqual({
    wide: { look: "sage", style: null },
    small: { look: "custom", style: { paint: "plum", blend: "slant" } },
    sky: { look: "lapis", style: null },
  });
});

it("designs the ayah of the day and the memorization map", async () => {
  await render(<WidgetStudio />);
  await press("Quran & Hadith");
  expect(screen.getByLabelText(/^Ayah of the day widget\. ./)).toBeTruthy();
  await press("Sage");
  await press("Translation");
  await act(async () => fireEvent.press(screen.getByText("Map")));
  expect(screen.getByLabelText(/^Memorization map widget\. ./)).toBeTruthy();
  /* Nothing is offered that the map would not show. */
  expect(screen.queryByLabelText("Night mark")).toBeNull();
  await press("Rose");
  expect(designs()).toEqual({ ayah: { look: "sage", style: { hideEnglish: true } }, map: { look: "rose", style: null } });
});

it("puts one design on every widget when asked", async () => {
  await render(<WidgetStudio />);
  await press("Small");
  await press("Rose");
  await press("Wide");
  await act(async () => fireEvent.press(screen.getByText("Your own")));
  await press("Forest background");
  await press("Use this design on every widget");
  expect(designs()).toBeNull();
  expect(usePrayer.getState().widgetLook).toBe("custom");
  expect(usePrayer.getState().widgetStyle).toMatchObject({ paint: "forest" });
});

it("shows or hides each part of the widget, and starts over", async () => {
  await render(<WidgetStudio />);
  expect(screen.getAllByText("LEESBURG").length).toBe(1);
  await press("Your city");
  expect(screen.queryByText("LEESBURG")).toBeNull();
  await press("Prayer dots");
  await press("Arabic names");
  await press("Countdown");
  await press("Hijri date");
  expect(designs()?.wide?.style).toMatchObject({ hidePlace: true, hideDots: true, arabic: true, hideCount: true, hijri: true });
  expect(screen.getAllByText("الفجر").length).toBeGreaterThan(0);
  await press("Start over");
  expect(designs()).toBeNull();
});

it("can take the prayer times off the wide widget, but never both halves", async () => {
  await render(<WidgetStudio />);
  expect(screen.getAllByText("Dhuhr").length).toBeGreaterThan(0);
  await press("Prayer times");
  expect(designs()?.wide?.style).toMatchObject({ hideList: true, hideNext: false });
  expect(screen.queryByText("Dhuhr")).toBeNull();
  await press("Next prayer");
  expect(designs()?.wide?.style).toMatchObject({ hideList: false, hideNext: true });
  expect(screen.getAllByText("Dhuhr").length).toBeGreaterThan(0);
});

it("has marks, their strength and letters", async () => {
  await render(<WidgetStudio />);
  await press("Night mark");
  await act(async () => fireEvent.press(screen.getByText("Stronger")));
  await act(async () => fireEvent.press(screen.getByText("Serif")));
  await act(async () => fireEvent.press(screen.getByText("Larger")));
  expect(designs()?.wide?.style).toMatchObject({ motif: "night", strong: true, font: "serif", big: true });
});

it("has the Lock Screen widgets, with what each shows and no colors", async () => {
  await render(<WidgetStudio />);
  await press("Lock Screen");
  expect(screen.queryByText("Ready made")).toBeNull();
  await act(async () => fireEvent.press(screen.getByText("City")));
  expect(screen.getAllByText("Leesburg").length).toBeGreaterThan(0);
  await press("Countdown");
  await press("Arabic name");
  await act(async () => fireEvent.press(screen.getByText("Symbol")));
  await act(async () => fireEvent.press(screen.getByText("With Hijri")));
  expect(usePrayer.getState().widgetStyle).toMatchObject({ lockTop: "city", lockNoCount: true, lockArabic: true, lockCircle: "symbol", lockInline: "hijri" });
  /* None of it is any one Home Screen widget's design. */
  expect(usePrayer.getState().widgetDesigns ?? null).toBeNull();
});
