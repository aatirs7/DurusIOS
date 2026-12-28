import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import Mushaf from "@/app/mushaf";
import { DEFAULT_LOOK, usePrefs } from "@/state/prefs";
import { getQuran } from "@/quran/remote";

import fixture from "./__fixtures__/mushaf-pages.json";

jest.mock("@/quran/remote", () => ({ ...jest.requireActual("@/quran/remote"), getQuran: jest.fn(() => Promise.reject(new Error("offline"))) }));
jest.mock("@/theme/lazyFonts", () => ({ ...jest.requireActual("@/theme/lazyFonts"), useFontsReady: () => true }));

const params: { page?: string } = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => params,
  useFocusEffect: () => {},
}));
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

describe("mushaf pages", () => {
  it("the page button goes on to ayah by ayah", async () => {
    usePrefs.setState({ reader: { ...DEFAULT_LOOK, layout: "flow" } });
    params.page = "3";
    await render(<Mushaf />);
    await fireEvent.press(screen.getByLabelText("Mushaf pages. Tap for ayah by ayah"));
    expect(usePrefs.getState().reader?.layout).toBe("ayah");
    usePrefs.setState({ reader: DEFAULT_LOOK });
  });

  it.each([
    ["1", "Al-Faatiha · Juz 1"],
    ["2", "Al-Baqara · Juz 1"],
    ["604", "Al-Ikhlaas, Al-Falaq, An-Naas · Juz 30"],
  ])("opens page %s", async (page, line) => {
    params.page = page;
    await render(<Mushaf />);
    expect(screen.getByText(`Page ${page} of 604`)).toBeTruthy();
    expect(screen.getByLabelText(`Page ${page}`)).toBeTruthy();
    /* The page after it can be the same surah and juz. */
    expect(screen.getAllByText(line).length).toBeGreaterThan(0);
  });

  it("without the printed lines, shows the ayahs rather than nothing", async () => {
    params.page = "604";
    await render(<Mushaf />);
    await act(async () => {});
    expect(screen.getAllByText(/﴿١﴾/).length).toBeGreaterThan(0);
  });

  it("draws the printed lines when their part lands, and colours them when asked", async () => {
    const real = (fixture as Record<string, string[]>)["300"];
    const blank = Array.from({ length: 15 }, () => "");
    let land: (v: unknown) => void = () => {};
    (getQuran as jest.Mock).mockImplementation((path: string) =>
      path === "mushaf/6" ? new Promise((r) => (land = r)) : Promise.reject(new Error("offline")),
    );
    params.page = "300";
    usePrefs.setState({ mushafTajweed: false });
    await render(<Mushaf />);
    await act(async () => land({ from: 251, pages: Array.from({ length: 50 }, (_, i) => (i === 49 ? real : blank)) }));
    /* The first line's words, each on its own, with no marks left in them. */
    expect(screen.getAllByText("وَلَقَدۡ").length).toBeGreaterThan(0);
    expect(screen.queryByText(/[{}]/)).toBeNull();
    const button = screen.getByLabelText("Tajweed colors");
    await fireEvent.press(button);
    expect(usePrefs.getState().mushafTajweed).toBe(true);
    expect(screen.getAllByText("دۡ").length).toBeGreaterThan(0);
    expect(screen.queryByText(/[{}]/)).toBeNull();
    usePrefs.setState({ mushafTajweed: false });
  });

  it("a tap on a coloured letter opens its own rule", async () => {
    const real = (fixture as Record<string, string[]>)["300"];
    (getQuran as jest.Mock).mockImplementation((path: string) =>
      path === "mushaf/6" ? Promise.resolve({ from: 251, to: 300, pages: Array.from({ length: 50 }, (_, i) => (i === 49 ? real : real.map(() => ""))) }) : Promise.reject(new Error("offline")),
    );
    params.page = "300";
    usePrefs.setState({ mushafTajweed: true });
    await render(<Mushaf />);
    await act(async () => {});
    /* A wasl alif on the page: grey, and one of several grey rules. */
    await fireEvent.press((await screen.findAllByText("\u0671"))[0]);
    expect(screen.getByText(/said only when you begin with it/)).toBeTruthy();
    await act(async () => usePrefs.setState({ mushafTajweed: false }));
  });

  it("the tajweed button opens the rules' names; one opens its card, and the button again puts it all away", async () => {
    params.page = "300";
    usePrefs.setState({ mushafTajweed: false });
    await render(<Mushaf />);
    expect(screen.queryByText("Qalqalah")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Tajweed colors"));
    await fireEvent.press(screen.getByLabelText("Qalqalah, what it means"));
    expect(screen.getByText(/slight bounce/)).toBeTruthy();
    expect(screen.getByLabelText("Hear the example")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Tajweed colors"));
    expect(usePrefs.getState().mushafTajweed).toBe(false);
    /* They fold back into the dots first (TajweedUnfold), then are gone. */
    await waitFor(() => expect(screen.queryByText("Ghunnah")).toBeNull());
    /* Colours left on from last time: the first tap opens the names, and the colours stay. */
    await act(async () => usePrefs.setState({ mushafTajweed: true }));
    await fireEvent.press(screen.getByLabelText("Tajweed colors"));
    expect(usePrefs.getState().mushafTajweed).toBe(true);
    expect(screen.getByText("Ghunnah")).toBeTruthy();
    await act(async () => usePrefs.setState({ mushafTajweed: false }));
  });

  it("a long press opens the ayah's card on the page itself", async () => {
    params.page = "604";
    await render(<Mushaf />);
    await act(async () => {});
    await fireEvent(screen.getAllByText(/﴿١﴾/)[0], "longPress");
    expect(screen.getByText("Al-Ikhlaas 112:1")).toBeTruthy();
    expect(screen.getByText("Memorized")).toBeTruthy();
  });

  it("the magnifying glass resizes the words and wraps them, and again puts the printed page back", async () => {
    const real = (fixture as Record<string, string[]>)["300"];
    (getQuran as jest.Mock).mockImplementation((path: string) =>
      path === "mushaf/6" ? Promise.resolve({ from: 251, to: 300, pages: Array.from({ length: 50 }, (_, i) => (i === 49 ? real : real.map(() => ""))) }) : Promise.reject(new Error("offline")),
    );
    params.page = "300";
    usePrefs.setState({ mushafZoom: undefined });
    await render(<Mushaf />);
    await act(async () => {});
    const glass = screen.getByLabelText("Larger words");
    const printedPx = StyleSheet.flatten(screen.getAllByText("وَلَقَدۡ")[0].props.style as never as { fontSize: number }).fontSize;
    expect(screen.getByTestId("mushaf-page-300")).toBeTruthy();
    await fireEvent.press(glass);
    expect(screen.queryByTestId("mushaf-page-300")).toBeNull();
    expect(screen.getByTestId("mushaf-zoom-300")).toBeTruthy();
    /* The letters themselves are larger, not only the lines further apart. */
    const px = (el: { props: Record<string, unknown> }) => StyleSheet.flatten(el.props.style as never as { fontSize: number }).fontSize;
    expect(px(screen.getAllByText("وَلَقَدۡ")[0])).toBeGreaterThan(printedPx * 1.3);
    expect(screen.getAllByText("وَلَقَدۡ").length).toBeGreaterThan(0);
    /* The other pages turn as before, and a held word still opens its ayah. */
    expect(screen.getByTestId("mushaf-list").props.scrollEnabled).toBe(true);
    await fireEvent(screen.getAllByText("وَلَقَدۡ")[0], "longPress");
    expect(screen.getByText("Memorized")).toBeTruthy();
    await fireEvent.press(glass);
    expect(screen.getByTestId("mushaf-page-300")).toBeTruthy();
    /* Left at the printed size, it opens larger again rather than looking the same. */
    await act(async () => usePrefs.setState({ mushafZoom: 1 }));
    await fireEvent.press(glass);
    expect(usePrefs.getState().mushafZoom).toBe(1.5);
  });

  it("the pages do not turn while one is zoomed in, and do again after", async () => {
    params.page = "50";
    await render(<Mushaf />);
    const at = (zoomScale: number) => ({ nativeEvent: { contentOffset: { x: 0, y: 0 }, layoutMeasurement: { width: 390, height: 800 }, contentSize: { width: 390, height: 800 }, zoomScale } });
    const page = () => screen.getByTestId("mushaf-page-50");
    const turns = () => screen.getByTestId("mushaf-list").props.scrollEnabled;
    expect(turns()).toBe(true);
    await fireEvent.scroll(page(), at(2));
    expect(turns()).toBe(false);
    await fireEvent.scroll(page(), at(1));
    expect(turns()).toBe(true);
    /* Still and without rebound until zoomed. */
    expect(page().props).toMatchObject({ bounces: false, bouncesZoom: false, showsHorizontalScrollIndicator: false });
  });
});
