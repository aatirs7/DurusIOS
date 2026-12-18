import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { duaFor, knownGift, useExtras, type Gift } from "@/state/extras";

import { GiftHost, GiftLinks } from "./GiftHost";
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
  useExtras.setState({ gift, looks: ["princess"] });
  await render(<GiftHost />);
  expect(screen.getByTestId("gift-welcome")).toBeTruthy();
  expect(screen.getByText("Haya")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("See it")));
  expect(screen.getByText("Six looks, made for Haya")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  expect(screen.getByText("A dua, chosen for you")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  expect(screen.getByText("To Princess Haya")).toBeTruthy();
  expect(screen.getByText("Two.")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Begin")));
  expect(screen.queryByTestId("gift-welcome")).toBeNull();
  expect(useExtras.getState().welcomed).toBe(true);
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
