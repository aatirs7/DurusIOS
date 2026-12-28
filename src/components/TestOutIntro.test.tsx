import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { claimFullScreen, resetFullScreen } from "@/lib/fullScreen";
import { useGuide } from "@/lib/guide";
import { daysUsed } from "@/lib/rating";
import { usePrefs } from "@/state/prefs";

import { TestOutIntro } from "./TestOutIntro";

let mockPath = "/today";
jest.mock("expo-router", () => ({ usePathname: () => mockPath }));

const wait = () => act(async () => void (await jest.advanceTimersByTimeAsync(1500)));

beforeEach(async () => {
  jest.useFakeTimers();
  mockPath = "/today";
  resetFullScreen();
  await AsyncStorage.clear();
  usePrefs.setState({ tipsSeen: ["learn"] });
  useGuide.setState({ open: null });
});
afterEach(() => jest.useRealTimers());

async function used(days: number) {
  await AsyncStorage.setItem("durus:rating", JSON.stringify({ days: Array.from({ length: days }, (_, i) => `2026-12-${20 + i}`), askedAt: null }));
  expect(await daysUsed()).toBe(days);
}

describe("TestOutIntro", () => {
  it("comes once in Learn, and opens the stages", async () => {
    await used(3);
    const onShow = jest.fn();
    const first = await render(<TestOutIntro onShow={onShow} />);
    await wait();
    expect(screen.getByText("Skip the words you know")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Show me"));
    expect(onShow).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Skip the words you know")).toBeNull();
    await first.unmount();
    resetFullScreen();
    await render(<TestOutIntro onShow={onShow} />);
    await wait();
    expect(screen.queryByText("Skip the words you know")).toBeNull();
  });

  it("waits for Learn's own tips on a first visit, then comes", async () => {
    await used(3);
    usePrefs.setState({ tipsSeen: [] });
    await render(<TestOutIntro onShow={() => {}} />);
    await wait();
    expect(screen.queryByText("New in Learn")).toBeNull();
    await act(async () => {
      usePrefs.setState({ tipsSeen: ["learn"] });
      useGuide.setState({ open: "learn" });
    });
    await wait();
    expect(screen.queryByText("New in Learn")).toBeNull();
    await act(async () => useGuide.setState({ open: null }));
    await wait();
    expect(screen.getByText("New in Learn")).toBeTruthy();
  });

  it("waits on another tab, on a first day, and behind another full screen", async () => {
    await used(1);
    const day1 = await render(<TestOutIntro onShow={() => {}} />);
    await wait();
    expect(screen.queryByText("New in Learn")).toBeNull();
    await day1.unmount();
    await used(3);
    mockPath = "/home";
    const home = await render(<TestOutIntro onShow={() => {}} />);
    await wait();
    expect(screen.queryByText("New in Learn")).toBeNull();
    await home.unmount();
    mockPath = "/today";
    claimFullScreen();
    await render(<TestOutIntro onShow={() => {}} />);
    await wait();
    expect(screen.queryByText("New in Learn")).toBeNull();
    /* Not marked as seen: it still has its turn coming. */
    expect(await AsyncStorage.getItem("durus:testOutIntro")).toBeNull();
  });
});
