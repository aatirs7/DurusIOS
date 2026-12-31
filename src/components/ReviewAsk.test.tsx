import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import { ReviewAsk } from "@/components/ReviewAsk";
import { resetFullScreen } from "@/lib/fullScreen";
import { noteUseDay, shouldAskForReview } from "@/lib/rating";

jest.mock("expo-router", () => ({ usePathname: () => "/home" }));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const DAY = 86_400_000;
const NOW = new Date(2027, 0, 5, 12).getTime();

describe("the ask for a review", () => {
  beforeEach(async () => {
    jest.useFakeTimers({ now: NOW });
    await AsyncStorage.clear();
    resetFullScreen();
    await noteUseDay(NOW - DAY);
    await noteUseDay(NOW);
  });
  afterEach(() => jest.useRealTimers());

  const open = async () => {
    await render(<ReviewAsk />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(4100);
    });
  };

  it("is over for good once somebody says they already rated, without opening the store", async () => {
    const link = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await open();
    await act(async () => fireEvent.press(screen.getByText("I already rated")));
    expect(screen.queryByText("Rate Durus 5 stars")).toBeNull();
    expect(link).not.toHaveBeenCalled();
    expect(await shouldAskForReview(NOW + 400 * DAY)).toBe(false);
  });

  it("comes back in two days after Maybe later", async () => {
    await open();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3100);
    });
    await act(async () => fireEvent.press(screen.getByText("Maybe later")));
    expect(await shouldAskForReview(NOW + DAY)).toBe(false);
    expect(await shouldAskForReview(NOW + 2 * DAY)).toBe(true);
  });
});
