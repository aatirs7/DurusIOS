import { act, fireEvent, render, screen } from "@testing-library/react-native";

import Home from "@/app/(tabs)/home";
import MapTab from "@/app/(tabs)/map";
import SurahReader from "@/app/surah/[n]";
import { DEFAULT_LOOK, usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";

/*
  Smoke renders for the screens a tester lands on. Search is now the launch
  screen for everyone, so a crash there would lock people out of the whole
  app, Learn included. These cannot judge how anything looks; they catch a
  screen that throws.
*/

const params: { n: string; ayah?: string } = { n: "1" };
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useSegments: () => [],
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => params,
  usePathname: () => "/home",
  useFocusEffect: () => {},
}));

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

describe("search home", () => {
  it("renders idle, then results for a name and for Arabic", async () => {
    await render(<Home />);
    expect(screen.getByText("What would you like to read?")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Search the Quran"), "kahf");
    expect(screen.getAllByText("Al-Kahf").length).toBeGreaterThan(0);

    await fireEvent.changeText(screen.getByLabelText("Search the Quran"), "الرحمن");
    /* Ayah results wait for their English, so they arrive a moment later, whole. */
    expect((await screen.findAllByText(/Showing|Ar-Rahmaan|Al-Faatiha/)).length).toBeGreaterThan(0);

    await fireEvent.changeText(screen.getByLabelText("Search the Quran"), "I feel anxious about work");
    /* A feeling expands into the ayahs and surahs it points to. */
    expect(await screen.findByText("For anxiety, worry")).toBeTruthy();
    expect(screen.getByLabelText("Ar-Ra'd 13:28")).toBeTruthy();
    expect(screen.getByLabelText("Surah Ash-Sharh")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Search the Quran"), "verses about parents");
    expect(await screen.findByText("For parents")).toBeTruthy();
    /* A range is one passage card. */
    expect(screen.getByLabelText("Al-Israa 17:23 to 24, 2 ayahs")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Search the Quran"), "meccan surahs");
    expect(await screen.findByText("Meccan surahs")).toBeTruthy();
  });
});

describe("reader", () => {
  it.each(["1", "2", "9"])("renders surah %s", async (n) => {
    params.n = n;
    params.ayah = n === "2" ? "255" : undefined;
    await render(<SurahReader />);
    /* Opened at 2:255, the list starts just above it instead of drawing 2:1 to 2:254 first. */
    expect(screen.getByLabelText(n === "2" ? "Ayah 255" : "Ayah 1")).toBeTruthy();
    if (n === "2") expect(screen.queryByLabelText("Ayah 1")).toBeNull();
    expect(screen.getByLabelText("Go to a surah or juz")).toBeTruthy();
  });
});

describe("map", () => {
  it("renders the four views on one screen", async () => {
    await render(<MapTab />);
    await fireEvent(screen.getByTestId("progress-pager"), "layout", { nativeEvent: { layout: { width: 390, height: 560 } } });
    for (const tab of ["Wall", "Juz", "Stats", "Week"]) expect(screen.getByText(tab)).toBeTruthy();
    expect(screen.getByText(/^Memorized \d/)).toBeTruthy();
    expect(screen.getByText(/Each square is one ayah/)).toBeTruthy();
    expect(screen.getByText("Reading this week")).toBeTruthy();
  });
});

describe("reader variants", () => {
  afterEach(() => usePrefs.setState({ reader: DEFAULT_LOOK }));

  it.each([
    ["flow", "night"],
    ["ayah", "sepia"],
    ["flow", "paper"],
  ] as const)("renders the %s layout on %s", async (layout, tone) => {
    usePrefs.setState({ reader: { ...DEFAULT_LOOK, layout, tone, font: "scheherazade", spacing: "airy", align: "center", numbers: true, marks: true } });
    params.n = "112";
    params.ayah = undefined;
    await render(<SurahReader />);
    expect(screen.getByLabelText("Reading view")).toBeTruthy();
  });

  it("the flowing page marks where a mushaf page begins, and nothing at the top of the surah", async () => {
    usePrefs.setState({ reader: { ...DEFAULT_LOOK, layout: "flow" } });
    params.n = "2";
    params.ayah = undefined;
    await render(<SurahReader />);
    /* Al-Baqarah starts page 2; 2:6 starts page 3. */
    expect(screen.queryByLabelText("Page 2")).toBeNull();
    expect(screen.getByLabelText("Page 3")).toBeTruthy();
  });

  it("opens the reading view sheet", async () => {
    params.n = "1";
    await render(<SurahReader />);
    await fireEvent.press(screen.getByLabelText("Reading view"));
    expect(screen.getByText("Line spacing")).toBeTruthy();
    expect(screen.getByText("Scheherazade")).toBeTruthy();
  });
});

describe("progress surah sheet", () => {
  it("marks ayahs already passed in the memorization test from the Mark button", async () => {
    jest.useFakeTimers();
    useQuranStatus.setState({ passed: [0, 1, 2] });
    try {
      await render(<MapTab />);
      await fireEvent.press(screen.getByLabelText(/^Mark (a surah|what you know)$/));
      await fireEvent.press(screen.getByLabelText(/^Al-Faatiha,/));
      await act(async () => {
        jest.advanceTimersByTime(500);
      });
      expect(screen.getByText("Ayah by ayah")).toBeTruthy();
      await fireEvent.press(screen.getByLabelText("Ayah 3"));
      expect(useQuranStatus.getState().events.at(-1)).toMatchObject({ type: "ayah_status_set", memorized: true });
    } finally {
      jest.useRealTimers();
    }
  });

  it("turns the sheet into the memorization test for ayahs not yet passed", async () => {
    jest.useFakeTimers();
    useQuranStatus.setState({ passed: [], events: [] });
    mockPush.mockClear();
    try {
      await render(<MapTab />);
      await fireEvent.press(screen.getByLabelText(/^Mark (a surah|what you know)$/));
      await fireEvent.press(screen.getByLabelText(/^Al-Faatiha,/));
      await act(async () => {
        jest.advanceTimersByTime(500);
      });
      await fireEvent.press(screen.getByLabelText("Ayah 3"));
      expect(screen.getByText("Memorization test")).toBeTruthy();
      /* Named by what it marks, the basmala with it, though that is shown and never tested. */
      expect(screen.getByText("Ayahs 1 to 3")).toBeTruthy();
      expect(mockPush).not.toHaveBeenCalled();
      expect(useQuranStatus.getState().events).toEqual([]);
      expect(screen.queryByText("Mark without a test")).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});

it("opens a longer surah at the ayah asked for, with nothing above it until the page is moved", async () => {
  params.n = "59";
  (params as { ayah?: string }).ayah = "10";
  await render(<SurahReader />);
  const held = () => screen.getByTestId("reader-list").props.data as number[];
  expect(held()[0]).toBe(9);
  await fireEvent(screen.getByTestId("reader-list"), "startReached", { distanceFromStart: 0 });
  expect(held()[0]).toBe(9);
  await fireEvent(screen.getByTestId("reader-list"), "scrollBeginDrag");
  expect(held()[0]).toBe(0);
  delete (params as { ayah?: string }).ayah;
});
