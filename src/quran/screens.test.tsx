import "react-native-gesture-handler/jestSetup";
import { FlatList } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import Home from "@/app/(tabs)/home";
import MapTab from "@/app/(tabs)/map";
import SurahReader from "@/app/surah/[n]";
import { DEFAULT_LOOK, usePrefs } from "@/state/prefs";
import { behindAyah, DAILY } from "@/quran/whyAyah";
import { useQuranStatus } from "@/state/quranStatus";

/*
  Smoke renders for the screens a tester lands on. Search is now the launch
  screen for everyone, so a crash there would lock people out of the whole
  app, Learn included. These cannot judge how anything looks; they catch a
  screen that throws.
*/

const params: { n: string; ayah?: string; stay?: string } = { n: "1" };
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockSetParams = jest.fn();
jest.mock("expo-router", () => ({
  useSegments: () => [],
  useRouter: () => ({ push: mockPush, replace: (...a: unknown[]) => mockReplace(...a), setParams: (p: object) => mockSetParams(p), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => params,
  usePathname: () => "/home",
  useFocusEffect: () => {},
}));

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

describe("search home", () => {
  it("has a line for every daily ayah", () => {
    for (const [s, a] of DAILY) expect(behindAyah(s, a)?.from).toBeTruthy();
  });

  it("opens today's ayah as a card over Search, with a way on to the reader", async () => {
    /* A Thursday, so an ayah and not Al Kahf. */
    jest.useFakeTimers({ now: new Date("2026-12-31T12:00:00") });
    await render(<Home />);
    mockPush.mockClear();
    await act(async () => fireEvent.press(screen.getByLabelText(/^Today's ayah/)));
    expect(mockPush).not.toHaveBeenCalled();
    /* Opened, so the chip no longer glitters. */
    expect(screen.queryByTestId("chip-glitter")).toBeNull();
    await act(async () => fireEvent.press(screen.getByLabelText("Close today's ayah")));
    expect(screen.queryByText("What it means")).toBeNull();
    await act(async () => fireEvent.press(screen.getByLabelText(/^Today's ayah/)));
    /* The Arabic first; then what it means, what is behind it, and the reader. */
    expect(screen.queryByText("Open in the reader")).toBeNull();
    await act(async () => fireEvent.press(screen.getByText("What it means")));
    expect(screen.getByText("Behind this ayah")).toBeTruthy();
    /* And back to the verse, by a button in sight. */
    await act(async () => fireEvent.press(screen.getByLabelText("Back to the ayah")));
    expect(screen.queryByText("Open in the reader")).toBeNull();
    await act(async () => fireEvent.press(screen.getByText("What it means")));
    await act(async () => fireEvent.press(screen.getByText("Open in the reader")));
    expect(mockPush).toHaveBeenCalledWith(expect.stringMatching(/^\/surah\/\d+\?ayah=\d+$/));
    expect(screen.queryByText("Open in the reader")).toBeNull();
    /* Left open past midnight, the day's ayah is the new day's: here a Friday. */
    await act(async () => jest.advanceTimersByTime(13 * 3_600_000));
    expect(screen.getByLabelText("It's Friday: read Al Kahf")).toBeTruthy();
    jest.useRealTimers();
  });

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
    expect(screen.getByText("With the Quran this week")).toBeTruthy();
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
    /* Moving within the reader keeps the flowing page. */
    params.stay = "1";
    await render(<SurahReader />);
    params.stay = undefined;
    /* Al-Baqarah starts page 2; 2:6 starts page 3. */
    expect(screen.queryByLabelText("Page 2")).toBeNull();
    expect(screen.getByLabelText("Page 3")).toBeTruthy();
  });

  it("pins a place in the surah from the top bar, marks it, and takes it off again", async () => {
    usePrefs.setState({ pins: {} });
    params.n = "112";
    params.ayah = undefined;
    await render(<SurahReader />);
    await act(async () => fireEvent.press(screen.getByLabelText(/^Pin your place at ayah 1$/)));
    expect(usePrefs.getState().pins?.[112]).toBe(1);
    await act(async () => fireEvent.press(screen.getByLabelText(/Tap to unpin$/)));
    expect(usePrefs.getState().pins?.[112]).toBeUndefined();
  });

  it("goes to the surah before and after from the top bar, and stops at either end of the Quran", async () => {
    /* In the same page: never a new one sliding in. */
    const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 450))));
    mockReplace.mockClear();
    mockSetParams.mockClear();
    mockSetParams.mockImplementation((p: { n: string }) => void (params.n = p.n));
    params.n = "67";
    params.ayah = undefined;
    const page = await render(<SurahReader />);
    const next = () => act(async () => fireEvent.press(screen.getByLabelText(/^Next surah, /)));
    await next();
    await settle();
    expect(mockSetParams).toHaveBeenLastCalledWith(expect.objectContaining({ n: "68" }));
    await page.rerender(<SurahReader />);
    expect(screen.getByLabelText("Next surah, Al-Haaqqa")).toBeTruthy();
    /* Two quick taps go two surahs on. */
    await next();
    await next();
    await settle();
    expect(mockSetParams).toHaveBeenCalledTimes(2);
    expect(params.n).toBe("70");
    await page.rerender(<SurahReader />);
    params.n = "1";
    await page.rerender(<SurahReader />);
    await act(async () => fireEvent.press(screen.getByLabelText("No previous surah")));
    params.n = "114";
    await page.rerender(<SurahReader />);
    await act(async () => fireEvent.press(screen.getByLabelText("No next surah")));
    await settle();
    expect(mockSetParams).toHaveBeenCalledTimes(2);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("every fresh opening starts on the Arabic with its translation, ayah by ayah", async () => {
    usePrefs.setState({ reader: { ...DEFAULT_LOOK, layout: "flow" }, readerView: "arabic", readerWords: true });
    params.n = "21";
    params.ayah = "87";
    await render(<SurahReader />);
    expect(usePrefs.getState().readerView).toBe("translation");
    expect(usePrefs.getState().readerWords).toBe(false);
    expect(usePrefs.getState().reader?.layout).toBe("ayah");
    params.ayah = undefined;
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

describe("a longer surah opened at an ayah", () => {
  const go = (p: object) => Object.assign(params, { n: "59", ayah: "10", top: undefined }, p);
  afterEach(() => Object.assign(params, { ayah: undefined, top: undefined }));
  const list = () => screen.getByTestId("reader-list");
  const first = () => (list().props.data as number[])[0];
  const settle = (ms = 30) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));

  it("where you left off, it is at the top, with nothing above it until the page is moved", async () => {
    go({ top: "1" });
    await render(<SurahReader />);
    expect(first()).toBe(9);
    await fireEvent(list(), "startReached", { distanceFromStart: 0 });
    expect(first()).toBe(9);
    await fireEvent(list(), "scrollBeginDrag");
    expect(first()).toBe(0);
  });

  it("asked for by itself, it is in the middle, and stays there as its English arrives, until the page is moved", async () => {
    go({});
    const to = jest.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {});
    await render(<SurahReader />);
    expect(first()).toBe(6);
    const tall = (height: number) => fireEvent(screen.getByTestId("asked-ayah"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 350, height } } });
    await tall(200);
    const at = () => to.mock.calls[to.mock.calls.length - 1][0] as { index: number; viewOffset: number };
    expect(at().index).toBe(3);
    const small = at().viewOffset;
    await tall(400);
    expect(at().viewOffset).toBe(small - 100);
    /* Taller than the page: its beginning shows. */
    await tall(5000);
    expect(at().viewOffset).toBeGreaterThan(0);
    /* The ones shown above it are not the ones you are on. */
    expect(screen.getByLabelText("Ayah 10")).toBeTruthy();
    await settle(900);
    expect(usePrefs.getState().lastRead).toEqual({ surah: 59, ayah: 10 });
    await fireEvent(list(), "scrollBeginDrag");
    const n = to.mock.calls.length;
    await tall(300);
    expect(to).toHaveBeenCalledTimes(n);
    to.mockRestore();
  });
});
