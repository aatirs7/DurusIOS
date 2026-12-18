import { fireEvent, render, screen } from "@testing-library/react-native";

import Read from "@/app/(tabs)/read";
import { globalIndex, quranText } from "@/quran/text";
import { usePrefs } from "@/state/prefs";

import { BookmarksSheet } from "./BookmarksSheet";

/* The bookmark at the top of Read and the list it opens (owner, 17 Dec). */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useSegments: () => [],
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
  usePathname: () => "/read",
  useFocusEffect: () => {},
}));

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const kursi = globalIndex(2, 255);
const cave = globalIndex(18, 10);
const rum = globalIndex(30, 21);

beforeEach(() => {
  mockPush.mockClear();
  usePrefs.setState({ bookmarks: [], bookmarkAt: {} });
});

describe("the bookmarks sheet", () => {
  it("says how to bookmark when there are none", async () => {
    await render(<BookmarksSheet visible onClose={() => {}} onOpen={() => {}} />);
    expect(screen.getByText("Tap an ayah while reading, then the bookmark, to keep it here.")).toBeTruthy();
  });

  it("lists each bookmark with its place and its Arabic, newest first", async () => {
    usePrefs.setState({ bookmarks: [kursi, cave, rum], bookmarkAt: { [kursi]: 100, [cave]: 300, [rum]: 200 } });
    await render(<BookmarksSheet visible onClose={() => {}} onOpen={() => {}} />);
    const places = screen.getAllByText(/^(Al-Kahf 18:10|Ar-Rum 30:21|Al-Baqara 2:255)$/).map((n) => n.props.children);
    expect(places).toEqual(["Al-Kahf 18:10", "Ar-Rum 30:21", "Al-Baqara 2:255"]);
    /* The ayah itself, exactly as it is in the Quran text. */
    expect(screen.getByText(quranText()[kursi])).toBeTruthy();
    expect(screen.getByText(quranText()[cave])).toBeTruthy();
  });

  it("opens the reader at the ayah", async () => {
    usePrefs.setState({ bookmarks: [cave], bookmarkAt: { [cave]: 1 } });
    const onOpen = jest.fn();
    await render(<BookmarksSheet visible onClose={() => {}} onOpen={onOpen} />);
    await fireEvent.press(screen.getByLabelText("Al-Kahf 18:10"));
    expect(onOpen).toHaveBeenCalledWith(18, 10);
  });

  it("removes a bookmark the way the reader does, and a second tap puts it back", async () => {
    usePrefs.setState({ bookmarks: [cave, kursi], bookmarkAt: { [cave]: 2, [kursi]: 1 } });
    await render(<BookmarksSheet visible onClose={() => {}} onOpen={() => {}} />);
    await fireEvent.press(screen.getAllByLabelText("Remove bookmark")[0]);
    expect(usePrefs.getState().bookmarks).toEqual([kursi]);
    /* The removal is stamped, so a backup merge does not bring it back. */
    expect(usePrefs.getState().bookmarkAt[cave]).toBeGreaterThan(2);
    /* Its card stays while the sheet is open. */
    expect(screen.getByLabelText("Al-Kahf 18:10")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Bookmark"));
    expect(usePrefs.getState().bookmarks).toContain(cave);
  });

  it("draws nothing while closed", async () => {
    usePrefs.setState({ bookmarks: [cave], bookmarkAt: { [cave]: 1 } });
    await render(<BookmarksSheet visible={false} onClose={() => {}} onOpen={() => {}} />);
    expect(screen.queryByText("Bookmarks")).toBeNull();
  });
});

describe("the Read tab", () => {
  it("has a bookmark in the top bar that opens the list, and a tap on one opens the reader there", async () => {
    usePrefs.setState({ bookmarks: [rum], bookmarkAt: { [rum]: 5 } });
    await render(<Read />);
    expect(screen.queryByLabelText("Remove bookmark")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Bookmarks"));
    expect(screen.getByLabelText("Remove bookmark")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Ar-Rum 30:21"));
    expect(mockPush).toHaveBeenCalledWith("/surah/30?ayah=21");
  });

  it("shows surah 30 as Ar-Rum", async () => {
    await render(<Read />);
    await fireEvent.changeText(screen.getByLabelText("Find a surah"), "room");
    expect(screen.getByText("Ar-Rum")).toBeTruthy();
  });
});
