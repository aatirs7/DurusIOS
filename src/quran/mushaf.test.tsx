import { fireEvent, render, screen } from "@testing-library/react-native";

import Mushaf from "@/app/mushaf";
import { DEFAULT_LOOK, usePrefs } from "@/state/prefs";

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
  it("the page button goes on to the flowing page", async () => {
    usePrefs.setState({ reader: DEFAULT_LOOK });
    params.page = "3";
    await render(<Mushaf />);
    await fireEvent.press(screen.getByLabelText("Mushaf pages. Tap for the flowing page"));
    expect(usePrefs.getState().reader?.layout).toBe("flow");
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
    expect(screen.getByText(line)).toBeTruthy();
  });
});
