import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ayahToShow, duaFor, knownGift, useExtras, type Gift } from "@/state/extras";

import { GiftHost, GiftLinks } from "./GiftHost";
import { NameBehind } from "./NameBehind";
import { SendAyah } from "./SendAyah";
import { useGiftShow } from "./show";

jest.mock("expo-router", () => ({ usePathname: () => "/home" }));
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const gift: Gift = {
  role: "her",
  name: "Haya",
  note: { eyebrow: "From the author", title: "To Princess Haya", body: ["One.", "Two."], sign: "A" },
  duas: [{ text: "First" }, { text: "Second", ayah: "25:74" }],
};

beforeEach(() => {
  useExtras.setState({ looks: [], gift: null, welcomed: false, duaSeen: null, _hydrated: true });
  useGiftShow.setState({ show: null });
});

it("is nothing at all for an account without the gift", async () => {
  await render(
    <>
      <GiftHost />
      <GiftLinks />
    </>,
  );
  expect(screen.queryByTestId("gift-welcome")).toBeNull();
  expect(screen.queryByTestId("gift-links")).toBeNull();
});

it("welcomes her once, through the looks to the note", async () => {
  useExtras.setState({ gift, looks: ["princess", "moonlit", "rose"] });
  await render(<GiftHost />);
  expect(screen.getByTestId("gift-welcome")).toBeTruthy();
  expect(screen.getByText("Haya")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("See it")));
  expect(screen.getByText("Three looks, made for Haya")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  expect(screen.getByText("A dua, chosen for you")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  expect(screen.getByText("To Princess Haya")).toBeTruthy();
  expect(screen.getByText("Two.")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Begin")));
  expect(screen.queryByTestId("gift-welcome")).toBeNull();
  expect(useExtras.getState().welcomed).toBe(true);
});

it("opens on the sky when the gift has places, and each star can be opened in any order", async () => {
  const places = [
    { look: "dubai" as const, label: "One place", line: "A line." },
    { look: "jade" as const, label: "Another", line: "B line." },
  ];
  useExtras.setState({ gift: { ...gift, places, nameArabic: "اسم", ending: { text: "The end", ref: "R" } }, looks: ["princess", "dubai", "jade"] });
  await render(<GiftHost />);
  await act(async () => fireEvent.press(screen.getByLabelText("Look up")));
  expect(screen.getByTestId("gift-stars")).toBeTruthy();
  /* The second first: nothing asks for an order. */
  await act(async () => fireEvent.press(screen.getByLabelText("Another")));
  expect(screen.getByText("B line.")).toBeTruthy();
  /* The way on is there before every star is opened. */
  await act(async () => fireEvent.press(screen.getByLabelText("Skip")));
  expect(screen.getByText("And these, made for you")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  expect(screen.getByText("Look for the glow")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  expect(screen.getByText("To Princess Haya")).toBeTruthy();
});

it("shows the giver nothing by itself, and each part from Settings", async () => {
  useExtras.setState({ gift: { ...gift, role: "giver" } });
  await render(
    <>
      <GiftHost />
      <GiftLinks />
    </>,
  );
  expect(screen.queryByTestId("gift-welcome")).toBeNull();
  expect(screen.getByText("Made for Haya")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Preview the Friday dua")));
  expect(screen.getByTestId("gift-dua")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Ameen")));
  await act(async () => fireEvent.press(screen.getByLabelText("Preview Haya's welcome")));
  expect(screen.getByTestId("gift-welcome")).toBeTruthy();
  /* Looking at it does not use up her one time. */
  expect(useExtras.getState().welcomed).toBe(false);
});

it("lets each choose an ayah for the other, nobody else, and asks twice", async () => {
  const none = await render(<SendAyah surah={13} ayah={28} />);
  expect(screen.queryByText(/home page/)).toBeNull();
  await none.unmount();
  useExtras.setState({ gift });
  const hers = await render(<SendAyah surah={13} ayah={28} />);
  expect(screen.getByText("Choose for A's home page")).toBeTruthy();
  await hers.unmount();
  useExtras.setState({ gift: { ...gift, role: "giver" } });
  await render(<SendAyah surah={13} ayah={28} />);
  await act(async () => fireEvent.press(screen.getByText("Choose for Haya's home page")));
  await act(async () => fireEvent.press(screen.getByText("Tap again to put it on Haya's home page")));
  /* Signed out here, so it says so rather than pretending. */
  expect(screen.getByText("Not saved. Tap to try again")).toBeTruthy();
});

it("shows a sent ayah until it is opened, and through that day", () => {
  const sent = { surah: 13, ayah: 28, at: "a", by: "giver" as const };
  const g = { ...gift, ayah: sent };
  expect(ayahToShow(gift, null, "2026-12-25")).toBeNull();
  expect(ayahToShow(g, null, "2026-12-30")).toBe(sent);
  expect(ayahToShow(g, { at: "a", day: "2026-12-25" }, "2026-12-25")).toBe(sent);
  expect(ayahToShow(g, { at: "a", day: "2026-12-25" }, "2026-12-26")).toBeNull();
  expect(ayahToShow(g, { at: "older", day: "2026-12-25" }, "2026-12-26")).toBe(sent);
  const raw = { role: "her", name: "Haya", note: { body: ["x"] } };
  expect(knownGift({ ...raw, ayah: sent })?.ayah).toEqual(sent);
  expect(knownGift({ ...raw, ayah: { ...sent, ayah: 44 } })?.ayah).toBeUndefined();
});

it("draws her name only where the gift carries it", async () => {
  await render(<NameBehind />);
  expect(screen.queryByTestId("name-behind", { includeHiddenElements: true })).toBeNull();
  await act(async () => useExtras.setState({ gift: { ...gift, nameArabic: "اسم" } }));
  expect(screen.getByTestId("name-behind", { includeHiddenElements: true })).toBeTruthy();
  await act(async () => useExtras.setState({ gift: { ...gift, role: "giver", nameArabic: "اسم" } }));
  expect(screen.queryByTestId("name-behind", { includeHiddenElements: true })).toBeNull();
});

it("keeps only places this build can draw", () => {
  const raw = { role: "her", name: "Haya", note: { body: ["x"] }, places: [{ look: "nowhere", label: "X" }, { look: "jade", label: "Y", line: "z" }, { look: "jade", label: "Twice" }], ending: { text: "t", ayah: "2:115" } };
  expect(knownGift(raw)?.places).toEqual([{ look: "jade", label: "Y", line: "z" }]);
  expect(knownGift(raw)?.ending).toEqual({ text: "t", ayah: "2:115" });
});

it("takes only a well formed gift, and turns the duas week by week", () => {
  expect(knownGift({ role: "her", name: "Haya", note: { body: ["x"] }, duas: [{ text: "d", ayah: "999:9999" }, { nope: 1 }] })?.duas).toEqual([{ text: "d" }]);
  expect(knownGift({ role: "other", name: "Haya", note: { body: ["x"] } })).toBeNull();
  expect(knownGift({ role: "her", name: "Haya", note: { body: [] } })).toBeNull();
  const a = duaFor(gift.duas, new Date(2026, 11, 18));
  const b = duaFor(gift.duas, new Date(2026, 11, 25));
  expect(a).not.toBe(b);
  expect(duaFor(gift.duas, new Date(2027, 0, 1))).toBe(a);
  expect(duaFor([], new Date())).toBeNull();
});
