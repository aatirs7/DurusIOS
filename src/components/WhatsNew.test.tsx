import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { resetFullScreen } from "@/lib/fullScreen";

import { useWhatsNew, WhatsNew } from "./WhatsNew";

/* What's new: once, only on the build after 20, and only for somebody who used Durus before it. */

let mockNew = true;
jest.mock("expo-router", () => ({ usePathname: () => "/home" }));
jest.mock("@/lib/wordAudio", () => ({ newBuild: () => mockNew }));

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
  resetFullScreen();
  await AsyncStorage.clear();
  useWhatsNew.setState({ open: false });
});
afterEach(() => jest.useRealTimers());

it("does not come on the build phones have now", async () => {
  mockNew = false;
  await days(5);
  await render(<WhatsNew />);
  await wait(3000);
  expect(open()).toBe(false);
});

it("comes once on the new build, and the voice in it can be tried", async () => {
  await days(5);
  const a = await render(<WhatsNew />);
  await wait(2100);
  expect(open()).toBe(true);
  expect(screen.getByText("Off: the Arabic alone")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Try it: change to Arabic, then English"));
  expect(screen.getByText("On: each ayah, then its translation")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Try it: change to Arabic only"));
  expect(screen.getByText("Off: the Arabic alone")).toBeTruthy();
  await fireEvent.press(screen.getByText("Got it"));
  expect(open()).toBe(false);
  await a.unmount();
  resetFullScreen();
  await render(<WhatsNew />);
  await wait(3000);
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
