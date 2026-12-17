import { fireEvent, render, screen } from "@testing-library/react-native";

import { AyahZoom } from "./AyahZoom";

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const no = () => {};
const card = (visible: boolean) => (
  <AyahZoom
    visible={visible}
    plain
    onClose={no}
    title="t"
    at={{ surah: 112, ayah: 1 }}
    arabic="\u0642\u064F\u0644"
    quran={{ fontFamily: "x" }}
    layer={{ key: "112:1", words: [{ position: 1, text: "\u0642\u064F\u0644", translit: "qul", meaning: "Say", audio: null }], translation: [{ text: "A line" }], audio: null }}
    layerState="ready"
    translationName="T"
    memorized={false}
    understood={false}
    bookmarked={false}
    onMemorized={no}
    onUnderstood={no}
    onBookmark={no}
  />
);

/* Owner, 17 Dec: held on the mushaf, an ayah opens as the Arabic alone, large; every time. */
it("on the mushaf it opens with every option off, and again the next time", async () => {
  const { rerender } = await render(card(true));
  expect(screen.getByText("\u0642\u064F\u0644")).toBeTruthy();
  for (const x of ["qul", "Say", "A line"]) expect(screen.queryByText(x, { exact: false })).toBeNull();
  await fireEvent.press(screen.getByLabelText("Word by word"));
  expect(screen.getByText("Say")).toBeTruthy();
  await rerender(card(false));
  await rerender(card(true));
  expect(screen.queryByText("Say")).toBeNull();
});
