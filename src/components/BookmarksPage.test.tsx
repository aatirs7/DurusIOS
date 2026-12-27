import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";

import Bookmarks from "@/app/bookmarks";
import Read from "@/app/(tabs)/read";
import { globalIndex, quranText } from "@/quran/text";
import { usePrefs } from "@/state/prefs";

/* The bookmarks page, its collections, and the bookmark at the top of Read that opens it (owner, 18 Dec). */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useSegments: () => [],
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
  usePathname: () => "/bookmarks",
  useFocusEffect: () => {},
}));

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const kursi = globalIndex(2, 255);
const cave = globalIndex(18, 10);
const rum = globalIndex(30, 21);
const st = () => usePrefs.getState();
const names = () => (st().bookmarkCollections ?? []).map((c) => c.name);
const inside = (name: string) => (st().bookmarkCollections ?? []).find((c) => c.name === name)?.ayahs;

beforeEach(() => {
  mockPush.mockClear();
  usePrefs.setState({ bookmarks: [], bookmarkAt: {}, bookmarkCollections: undefined, bookmarkCollectionsGone: undefined });
});

/* Collections made one after another, at times a millisecond apart, so their order is certain. */
let made = Date.UTC(2026, 11, 18);
const make = (name: string, ayahs: number[] = []) => {
  made += 1;
  const id = `c${made.toString(36)}`;
  usePrefs.setState({ bookmarkCollections: [...(st().bookmarkCollections ?? []), { id, name, ayahs, made, at: made }] });
  return id;
};

const three = () => usePrefs.setState({ bookmarks: [kursi, cave, rum], bookmarkAt: { [kursi]: 100, [cave]: 300, [rum]: 200 } });

describe("the bookmarks page", () => {
  it("says how to bookmark when there are none", async () => {
    await render(<Bookmarks />);
    expect(screen.getByText("While reading, tap the bookmark under an ayah, or hold the ayah and tap the bookmark. It is kept here.")).toBeTruthy();
    expect(screen.getByLabelText("New collection")).toBeTruthy();
  });

  it("lists every bookmark under All with its place and its Arabic, newest first", async () => {
    three();
    await render(<Bookmarks />);
    const places = screen.getAllByText(/^(Al-Kahf 18:10|Ar-Rum 30:21|Al-Baqara 2:255)$/).map((n) => n.props.children);
    expect(places).toEqual(["Al-Kahf 18:10", "Ar-Rum 30:21", "Al-Baqara 2:255"]);
    expect(screen.getByText("3 ayahs")).toBeTruthy();
    /* The ayah itself, exactly as it is in the Quran text. */
    expect(screen.getByText(quranText()[kursi])).toBeTruthy();
  });

  it("opens the ayah to read over the page, and the button under it goes to its surah", async () => {
    three();
    await render(<Bookmarks />);
    await fireEvent.press(screen.getByLabelText("Al-Kahf 18:10"));
    expect(mockPush).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText("Open Al-Kahf 18:10 in the reader"));
    expect(mockPush).toHaveBeenCalledWith("/surah/18?ayah=10");
  });

  it("makes a collection from the row of names, opens it, renames it and deletes it without losing a bookmark", async () => {
    three();
    await render(<Bookmarks />);
    await fireEvent.press(screen.getByLabelText("New collection"));
    await fireEvent.changeText(screen.getByLabelText("Collection name"), "  Friday ");
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(names()).toEqual(["Friday"]);
    /* It is open, and empty. */
    expect(screen.getByText("0 ayahs in Friday")).toBeTruthy();
    expect(screen.getByText(/Nothing in this collection yet/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Rename Friday"));
    await fireEvent.changeText(screen.getByLabelText("Collection name"), "Jumuah");
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(names()).toEqual(["Jumuah"]);

    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await fireEvent.press(screen.getByLabelText("Delete Jumuah"));
    /* Asked first, and told the ayahs stay. */
    expect(alert).toHaveBeenCalledWith("Delete Jumuah?", "The ayahs in it stay bookmarked.", expect.any(Array));
    expect(names()).toEqual(["Jumuah"]);
    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    await act(async () => buttons.find((x) => x.text === "Delete")?.onPress?.());
    alert.mockRestore();
    expect(names()).toEqual([]);
    expect(Object.keys(st().bookmarkCollectionsGone ?? {})).toHaveLength(1);
    expect(st().bookmarks).toEqual([kursi, cave, rum]);
    /* Back on All, with every bookmark still listed. */
    expect(screen.getByText("3 ayahs")).toBeTruthy();
  });

  it("does not save a collection with no name", async () => {
    await render(<Bookmarks />);
    await fireEvent.press(screen.getByLabelText("New collection"));
    await fireEvent.changeText(screen.getByLabelText("Collection name"), "   ");
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(names()).toEqual([]);
    await fireEvent.press(screen.getByLabelText("Cancel"));
    expect(screen.queryByLabelText("Collection name")).toBeNull();
  });

  it("puts an ayah in several collections and takes it out, from its card", async () => {
    three();
    make("Friday");
    make("Duas");
    await render(<Bookmarks />);
    await fireEvent.press(screen.getByLabelText("Add Al-Kahf 18:10 to a collection"));
    await fireEvent.press(screen.getByLabelText("Add to Friday"));
    await fireEvent.press(screen.getByLabelText("Add to Duas"));
    expect(inside("Friday")).toEqual([cave]);
    expect(inside("Duas")).toEqual([cave]);
    /* The card now names them. */
    expect(screen.getByLabelText("Collections for Al-Kahf 18:10: Friday, Duas")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Take out of Friday"));
    expect(inside("Friday")).toEqual([]);
    expect(st().bookmarks).toContain(cave);
  });

  it("makes a collection for an ayah straight from its card", async () => {
    three();
    await render(<Bookmarks />);
    await fireEvent.press(screen.getByLabelText("Add Ar-Rum 30:21 to a collection"));
    await fireEvent.press(screen.getByLabelText("New collection for this ayah"));
    await fireEvent.changeText(screen.getByLabelText("Collection name"), "Marriage");
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(inside("Marriage")).toEqual([rum]);
    /* Still on All. */
    expect(screen.getByText("3 ayahs")).toBeTruthy();
  });

  it("browses one collection", async () => {
    three();
    const id = make("Friday", [cave, kursi]);
    expect(id).toBeTruthy();
    await render(<Bookmarks />);
    await fireEvent.press(screen.getByLabelText("Friday"));
    expect(screen.getByText("2 ayahs in Friday")).toBeTruthy();
    expect(screen.queryByLabelText("Ar-Rum 30:21")).toBeNull();
    expect(screen.getByLabelText("Al-Kahf 18:10")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("All"));
    expect(screen.getByLabelText("Ar-Rum 30:21")).toBeTruthy();
  });

  it("removing a bookmark takes it out of every collection, and a second tap puts it all back", async () => {
    three();
    make("Friday", [cave]);
    make("Duas", [cave, rum]);
    await render(<Bookmarks />);
    await fireEvent.press(screen.getByLabelText("Remove bookmark, Al-Kahf 18:10"));
    expect(st().bookmarks).toEqual([kursi, rum]);
    expect(inside("Friday")).toEqual([]);
    expect(inside("Duas")).toEqual([rum]);
    /* The removal is stamped, so a backup merge does not bring it back. */
    expect(st().bookmarkAt[cave]).toBeGreaterThan(300);
    /* Its card stays while the page is open. */
    expect(screen.getByLabelText("Al-Kahf 18:10")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Bookmark Al-Kahf 18:10"));
    expect(st().bookmarks).toContain(cave);
    expect(inside("Friday")).toEqual([cave]);
    expect(inside("Duas")).toEqual([rum, cave]);
  });

  it("a bookmark put back does not return to a collection it was taken out of on purpose", async () => {
    three();
    make("Friday", [cave]);
    make("Duas", [cave]);
    await render(<Bookmarks />);
    await fireEvent.press(screen.getByLabelText("Collections for Al-Kahf 18:10: Friday, Duas"));
    await fireEvent.press(screen.getByLabelText("Take out of Friday"));
    await fireEvent.press(screen.getByLabelText("Remove bookmark, Al-Kahf 18:10"));
    await fireEvent.press(screen.getByLabelText("Bookmark Al-Kahf 18:10"));
    expect(inside("Friday")).toEqual([]);
    expect(inside("Duas")).toEqual([cave]);
  });
});

describe("the Read tab", () => {
  it("has a bookmark in the top bar that opens the bookmarks page", async () => {
    usePrefs.setState({ bookmarks: [rum], bookmarkAt: { [rum]: 5 } });
    await render(<Read />);
    await fireEvent.press(screen.getByLabelText("Bookmarks"));
    expect(mockPush).toHaveBeenCalledWith("/bookmarks");
  });

  it("shows surah 30 as Ar-Rum", async () => {
    await render(<Read />);
    await fireEvent.changeText(screen.getByLabelText("Find a surah"), "room");
    expect(screen.getByText("Ar-Rum")).toBeTruthy();
  });
});

describe("the bookmarks page's small helpers", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { savedLine, matches } = require("@/app/bookmarks") as typeof import("@/app/bookmarks");
  it("says when an ayah was saved", () => {
    const now = new Date(2026, 11, 18, 15).getTime();
    expect(savedLine(undefined, now)).toBeNull();
    expect(savedLine(new Date(2026, 11, 18, 1).getTime(), now)).toBe("Saved today");
    expect(savedLine(new Date(2026, 11, 17, 23).getTime(), now)).toBe("Saved yesterday");
    expect(savedLine(new Date(2026, 11, 8, 9).getTime(), now)).toBe("Saved 10 days ago");
  });
  it("finds by a surah's name or number, or a place", () => {
    /* Al-Kahf 18:10 is global ayah 2150 (index 2149). */
    const g = 2149;
    expect(matches(g, "")).toBe(true);
    expect(matches(g, "kahf")).toBe(true);
    expect(matches(g, "alkahf")).toBe(true);
    expect(matches(g, "18")).toBe(true);
    expect(matches(g, "18:1")).toBe(true);
    expect(matches(g, "19:")).toBe(false);
    expect(matches(g, "yusuf")).toBe(false);
  });
});
