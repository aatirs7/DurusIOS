import { FlatList } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import SurahReader from "@/app/surah/[n]";
import { rowDraws } from "@/components/ReaderRow";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";

/* The reader draws a row again only when that row changes (src/components/ReaderRow.tsx). */

const params: { n: string; ayah?: string } = { n: "112" };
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

describe("reader rows", () => {
  it("a tap or a mark redraws only that ayah", async () => {
    await render(<SurahReader />);
    expect(screen.getByLabelText("Ayah 4")).toBeTruthy();
    rowDraws.n = 0;
    await fireEvent.press(screen.getByLabelText("Ayah 2"));
    const afterTap = rowDraws.n;
    /* A tap changes nothing now (owner, 25 Dec), so nothing redraws. */
    expect(afterTap).toBe(0);
    rowDraws.n = 0;
    await act(async () => {
      useQuranStatus.getState().setAyah(6223, "memorized", true); // 112:3
    });
    expect(rowDraws.n).toBe(1);
  });

  it("changing between the rows and the flowing page starts the new list at the ayah, with nothing scrolled", async () => {
    Object.assign(params, { n: "2", ayah: "150" });
    const scrolls = jest.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {});
    const settle = (ms: number) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
    const first = () => screen.getAllByLabelText(/^Ayah \d+$/)[0].props.accessibilityLabel;
    await render(<SurahReader />);
    await settle(200);
    scrolls.mockClear();
    await act(async () => usePrefs.getState().setReader({ layout: "flow" }));
    await settle(300);
    expect(screen.queryByLabelText("Ayah 150")).toBeNull();
    await act(async () => usePrefs.getState().setReader({ layout: "ayah" }));
    await settle(300);
    expect(first()).toBe("Ayah 150");
    expect(scrolls).not.toHaveBeenCalled();
    scrolls.mockRestore();
  });

  it("a surah that fits the screen stays still; a longer one scrolls (owner, 17 Dec)", async () => {
    Object.assign(params, { n: "1", ayah: undefined });
    await render(<SurahReader />);
    const list = () => screen.getByTestId("reader-list");
    const size = (h: number) => fireEvent(list(), "contentSizeChange", 393, h);
    expect(list().props.scrollEnabled).toBe(true);
    await size(600);
    expect(list().props.scrollEnabled).toBe(false);
    await size(4000);
    expect(list().props.scrollEnabled).toBe(true);
  });
});
