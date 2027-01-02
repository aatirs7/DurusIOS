import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { resetFullScreen } from "@/lib/fullScreen";
import { useExtras } from "@/state/extras";

import { NEWS } from "./intro/News";
import { useWhatsNew, WhatsNew } from "./WhatsNew";

/* What's new: once, only on the build after 20, and only for somebody who used Durus before it. */

let mockNew = true;
let mockDue = false;
const mockStore = jest.fn();
jest.mock("@/lib/storeUpdate", () => ({ updateDue: async () => mockDue, openStore: () => mockStore() }));
jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }) }));
jest.mock("expo-router", () => ({ usePathname: () => "/home" }));
jest.mock("@/lib/wordAudio", () => ({ newBuild: () => mockNew, canPlayWordAudio: () => false }));

const days = (n: number) => AsyncStorage.setItem("durus:rating", JSON.stringify({ days: Array.from({ length: n }, (_, i) => `2026-12-${String(10 + i)}`), askedAt: null }));
const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
const open = () => useWhatsNew.getState().open;

beforeEach(async () => {
  jest.useFakeTimers();
  mockNew = true;
  mockDue = false;
  mockStore.mockClear();
  resetFullScreen();
  await AsyncStorage.clear();
  useWhatsNew.setState({ open: false, update: undefined, from: undefined });
});
afterEach(() => jest.useRealTimers());

it("does not come on the build phones have now", async () => {
  mockNew = false;
  await days(5);
  await render(<WhatsNew />);
  await wait(3000);
  expect(open()).toBe(false);
});

const press = async (label: string) => {
  await fireEvent.press(screen.getByLabelText(label));
  await wait(50);
};
/* The pictures wait to know their size, which a test never tells them by itself. */
const size = () => act(async () => { fireEvent(screen.getByTestId("news-art"), "layout", { nativeEvent: { layout: { width: 375, height: 380, x: 0, y: 0 } } }); });

it("comes once on the new build, a page each, back and forth, to the end", async () => {
  await days(5);
  const a = await render(<WhatsNew />);
  await wait(2100);
  expect(open()).toBe(true);
  await size();
  /* It says what it is before the first thing in it. */
  expect(screen.getByText("What’s new\nin Durus")).toBeTruthy();
  expect(screen.queryByText(NEWS[0].title)).toBeNull();
  await press("Next");
  for (let i = 0; i < NEWS.length; i++) {
    expect(screen.getByText(NEWS[i].title)).toBeTruthy();
    if (i === 1) {
      await press("Back");
      expect(screen.getByText(NEWS[0].title)).toBeTruthy();
      await press("Next");
    }
    await press(i === NEWS.length - 1 ? "Done" : "Next");
  }
  expect(open()).toBe(false);
  await a.unmount();
  resetFullScreen();
  await render(<WhatsNew />);
  await wait(3000);
  expect(open()).toBe(false);
});

it("can be skipped from the first page", async () => {
  await days(5);
  await render(<WhatsNew />);
  await wait(2100);
  await press("Skip");
  expect(open()).toBe(false);
});

it("never comes to somebody who began with this build", async () => {
  await days(1);
  const a = await render(<WhatsNew />);
  await wait(3000);
  await a.unmount();
  await days(4);
  await render(<WhatsNew />);
  await wait(3000);
  expect(open()).toBe(false);
});

it("on the build phones have now, opens once for the owner and for nobody else", async () => {
  mockNew = false;
  await days(5);
  const gift = { role: "her" } as never;
  useExtras.setState({ gift, welcomed: true });
  const a = await render(<WhatsNew />);
  await wait(3000);
  expect(open()).toBe(false);
  await a.unmount();
  useExtras.setState({ gift: { role: "giver" } as never });
  const b = await render(<WhatsNew />);
  await wait(2100);
  expect(open()).toBe(true);
  await act(async () => useWhatsNew.setState({ open: false }));
  await b.unmount();
  resetFullScreen();
  const d = await render(<WhatsNew />);
  await wait(3000);
  expect(open()).toBe(false);
  await d.unmount();
  useExtras.setState({ gift: null, welcomed: false });
});

it("on the build before, once the new one is out: what is new, then Update, and no way past it", async () => {
  mockNew = false;
  mockDue = true;
  await days(5);
  const a = await render(<WhatsNew />);
  await wait(100);
  expect(open()).toBe(true);
  await size();
  for (let i = 0; i <= NEWS.length; i++) {
    expect(screen.queryByLabelText("Skip")).toBeNull();
    expect(screen.queryByLabelText("Done")).toBeNull();
    await press("Next");
  }
  expect(screen.getByText("Update to get it all")).toBeTruthy();
  await press("Update");
  expect(mockStore).toHaveBeenCalledTimes(1);
  expect(open()).toBe(true);
  await a.unmount();
  /* Opened again without updating: straight to Update. */
  resetFullScreen();
  useWhatsNew.setState({ open: false });
  const b = await render(<WhatsNew />);
  await wait(100);
  expect(open()).toBe(true);
  expect(screen.getByLabelText("Update")).toBeTruthy();
  await b.unmount();
  /* And in the new build it has been seen. */
  mockNew = true;
  resetFullScreen();
  useWhatsNew.setState({ open: false });
  await render(<WhatsNew />);
  await wait(3000);
  expect(open()).toBe(false);
});
