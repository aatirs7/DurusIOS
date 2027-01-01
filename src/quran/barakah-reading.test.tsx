import { act, fireEvent, render } from "@testing-library/react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";

import AdhkarWalk from "@/app/adhkar/[time]";

import Barakah from "@/app/(tabs)/barakah";
import { A_DAY, ADHKAR, EVERY_DAY, adhkarFor, adhkarOn, pick } from "@/barakah/adhkar";
import { SURAHS } from "@/quran/tanzil";
import { localToday, useBarakah } from "@/state/barakah";
import { usePrefs } from "@/state/prefs";

jest.mock("expo-router", () => ({
  useFocusEffect: () => {},
  useSegments: () => [], useRouter: () => ({ push: jest.fn(), back: jest.fn() }), usePathname: () => "/barakah", useLocalSearchParams: () => ({ time: "evening" }) }));

/* Reading the goal's worth of ayahs ticks the daily Quran portion, once. */
describe("barakah reading link", () => {
  beforeEach(() => {
    useBarakah.setState({ _hydrated: true, events: [], tracked: ["fajr", "quran"], since: localToday() });
    usePrefs.setState({ readingGoal: 3, readLog: {} });
  });

  it("ticks the portion when today's reading reaches the goal", async () => {
    usePrefs.setState({ readLog: { [localToday()]: [1, 2, 3] } });
    await render(<Barakah />);
    await act(async () => {});
    expect(useBarakah.getState().events.some((e) => e.practiceId === "quran" && e.value === 1)).toBe(true);
  });

  it("leaves a card alone once it was touched by hand today", async () => {
    useBarakah.setState({ events: [{ at: 1, day: localToday(), practiceId: "quran", value: 0 }] });
    usePrefs.setState({ readLog: { [localToday()]: [1, 2, 3, 4] } });
    await render(<Barakah />);
    await act(async () => {});
    expect(useBarakah.getState().events).toHaveLength(1);
  });

  it("does nothing below the goal", async () => {
    usePrefs.setState({ readLog: { [localToday()]: [1] } });
    await render(<Barakah />);
    await act(async () => {});
    expect(useBarakah.getState().events).toHaveLength(0);
  });
});

describe("adhkar walkthrough content", () => {
  it("has both times, unique ids, real Quran refs and text for every step", () => {
    expect(adhkarFor("morning").length).toBeGreaterThan(15);
    expect(adhkarFor("evening").length).toBeGreaterThan(15);
    expect(new Set(ADHKAR.map((d) => d.id)).size).toBe(ADHKAR.length);
    for (const d of ADHKAR) {
      expect(d.repeat).toBeGreaterThan(0);
      expect(d.arabic || d.quran).toBeTruthy();
      for (const t of ["morning", "evening"] as const) {
        expect(pick(d.translit, t).length).toBeGreaterThan(5);
        expect(pick(d.meaning, t).length).toBeGreaterThan(5);
        if (d.arabic) expect(pick(d.arabic, t)).toMatch(/[؀-ۿ]/);
      }
      for (const [s, a, b] of d.quran ?? []) {
        expect(a).toBeGreaterThanOrEqual(1);
        expect(b).toBeLessThanOrEqual(SURAHS[s - 1].ayahs);
      }
    }
  });
});

describe("a day's adhkar", () => {
  const days = (n: number) => Array.from({ length: n }, (_, k) => new Date(Date.UTC(2026, 11, 28 + k)).toISOString().slice(0, 10));
  it("changes from day to day, keeps three every day, and leaves none out", () => {
    for (const t of ["morning", "evening"] as const) {
      const all = adhkarFor(t).map((d) => d.id);
      const sets = days(30).map((day) => {
        const { list, today } = adhkarOn(t, day);
        expect(today).toBe(EVERY_DAY.length + A_DAY);
        /* Every one is still there, once. */
        expect(list.map((d) => d.id).sort()).toEqual([...all].sort());
        const ids = list.slice(0, today).map((d) => d.id);
        for (const id of EVERY_DAY) expect(ids).toContain(id);
        /* The same all day. */
        expect(adhkarOn(t, day).list.map((d) => d.id)).toEqual(list.map((d) => d.id));
        return ids;
      });
      for (let k = 1; k < sets.length; k++) expect(sets[k]).not.toEqual(sets[k - 1]);
      expect(new Set(sets.slice(0, 5).flat()).size).toBe(all.length);
    }
  });
});

describe("adhkar walkthrough screen", () => {
  beforeEach(() => {
    useBarakah.setState({ _hydrated: true, events: [], tracked: ["eveningAdhkar"], since: localToday(), adhkarRun: null });
  });

  it("walks the evening adhkar and marks the practice at the end", async () => {
    const screen = await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }}>
        <AdhkarWalk />
      </SafeAreaProvider>,
    );
    expect(screen.getAllByText("Ayat al-Kursi").length).toBeGreaterThan(0);
    /* Today's few are the day's adhkar; the rest are there for whoever wants them. */
    const n = EVERY_DAY.length + A_DAY;
    expect(screen.getByText(`1 of ${n}`)).toBeTruthy();
    for (let k = 0; k < n; k++) await act(async () => fireEvent.press(screen.getByLabelText("Skip")));
    expect(screen.getByText("Evening adhkar complete")).toBeTruthy();
    expect(useBarakah.getState().events.some((e) => e.practiceId === "eveningAdhkar" && e.value === 1)).toBe(true);
    const all = adhkarFor("evening").length;
    await act(async () => fireEvent.press(screen.getByText(`Say the other ${all - n} too`)));
    expect(screen.getByText(`${n + 1} of ${all}`)).toBeTruthy();
    for (let k = n; k < all; k++) await act(async () => fireEvent.press(screen.getByLabelText("Skip")));
    expect(screen.getByText("Evening adhkar complete")).toBeTruthy();
    expect(screen.queryByText(/^Say the other/)).toBeNull();
  });
});

describe("a count on a tile", () => {
  const n = () => useBarakah.getState().events.at(-1)?.value;
  beforeEach(() => {
    useBarakah.setState({ _hydrated: true, events: [], tracked: ["istighfar"], since: localToday() });
  });
  it("is not lost to a tap on the tick, and can be started over and brought back from the card", async () => {
    const screen = await render(<Barakah />);
    for (let k = 0; k < 5; k++) await act(async () => fireEvent.press(screen.getByLabelText("Dhikr, add one")));
    await act(async () => fireEvent.press(screen.getByLabelText("Dhikr done")));
    expect(n()).toBe(6);
    await act(async () => fireEvent(screen.getByLabelText("Dhikr, add one"), "longPress"));
    await act(async () => fireEvent.press(screen.getByLabelText("One less")));
    expect(n()).toBe(5);
    await act(async () => fireEvent.press(screen.getByText("Start over")));
    expect(n()).toBe(0);
    await act(async () => fireEvent.press(screen.getByText("Bring back 5")));
    expect(n()).toBe(5);
  });
  it("looks back over prayers and practices", async () => {
    const day = localToday();
    useBarakah.setState({ events: [{ at: 1, day, practiceId: "fajr", value: 1 }, { at: 2, day, practiceId: "prayer:asr", value: 0.5 }, { at: 3, day, practiceId: "istighfar", value: 1200 }] });
    const screen = await render(<Barakah />);
    await act(async () => fireEvent.press(screen.getByText("Looking back", { includeHiddenElements: true })));
    expect(screen.getByLabelText("Fajr, 1 on time, 0 late")).toBeTruthy();
    expect(screen.getByLabelText("Asr, 0 on time, 1 late")).toBeTruthy();
    expect(screen.getByText("1,200")).toBeTruthy();
    for (const r of ["7 days", "Month"]) await act(async () => fireEvent.press(screen.getByText(r)));
    expect(screen.getByText("Day by day")).toBeTruthy();
  });
});

describe("the practices, four to a page", () => {
  const five = ["fajr", "morningAdhkar", "eveningAdhkar", "quran", "istighfar"];
  const show = async (tracked: string[]) => {
    useBarakah.setState({ _hydrated: true, events: [], tracked, since: localToday() });
    return render(<Barakah />);
  };
  it("stays one still page up to four, and goes sideways past that", async () => {
    const four = await show(five.slice(0, 4));
    expect(four.queryByLabelText(/^Page 1 of/)).toBeNull();
    expect(four.getByTestId("practice-pages").props.scrollEnabled).toBe(false);
    await four.unmount();
    const more = await show(five);
    expect(more.getByLabelText(/^Page 1 of 2/)).toBeTruthy();
    expect(more.getByTestId("practice-pages").props).toMatchObject({ horizontal: true, pagingEnabled: true, scrollEnabled: true });
    expect(more.getByLabelText("Dhikr, add one")).toBeTruthy();
  });
  it("names the page it is on", async () => {
    usePrefs.setState({ practicesSwiped: undefined });
    const screen = await show(five);
    expect(screen.getByText("Swipe sideways for more")).toBeTruthy();
    await act(async () => fireEvent.scroll(screen.getByTestId("practice-pages"), { nativeEvent: { contentOffset: { x: 5000, y: 0 } } }));
    expect(screen.getByLabelText(/^Page 2 of 2/)).toBeTruthy();
    /* Once they have done it, the words go for good. */
    expect(screen.queryByText("Swipe sideways for more")).toBeNull();
  });
});
