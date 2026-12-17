import { act, fireEvent, render, screen } from "@testing-library/react-native";

import SurahReader from "@/app/surah/[n]";
import { rowDraws } from "@/components/ReaderRow";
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
    expect(afterTap).toBeGreaterThan(0);
    expect(afterTap).toBeLessThanOrEqual(1);
    rowDraws.n = 0;
    await act(async () => {
      useQuranStatus.getState().setAyah(6223, "memorized", true); // 112:3
    });
    expect(rowDraws.n).toBe(1);
  });

  it("marks where mushaf pages begin", async () => {
    params.n = "67";
    await render(<SurahReader />);
    expect(screen.getByText("Page 562")).toBeTruthy();
    params.n = "112";
  });
});
