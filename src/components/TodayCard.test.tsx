import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { TodayCard } from "./TodayCard";

/* Today's ayah: over to its meaning and back again, by a swipe as well as by the buttons (owner, 28 Dec). */
jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

type Move = (e: { translationX: number; velocityX: number }) => void;
const mockPan: { onUpdate?: Move; onEnd?: Move } = {};
jest.mock("react-native-gesture-handler", () => {
  const pan: object = new Proxy({}, { get: (_t, k: string) => (f: Move) => (k === "onUpdate" || k === "onEnd" ? (mockPan[k] = f) : null, pan) });
  const pass = ({ children }: { children: React.ReactNode }) => children;
  return { GestureDetector: pass, GestureHandlerRootView: pass, Gesture: { Pan: () => pan, Native: () => ({}) } };
});
const swipe = (x: number, velocityX = 0) =>
  act(async () => {
    mockPan.onUpdate?.({ translationX: x / 2, velocityX });
    mockPan.onEnd?.({ translationX: x, velocityX });
  });
const onMeaning = () => screen.queryByLabelText("Back to the ayah") !== null;

it("swipes on to the meaning and back to the ayah", async () => {
  await render(<TodayCard at={{ surah: 25, ayah: 74 }} onClose={jest.fn()} onRead={jest.fn()} />);
  expect(onMeaning()).toBe(false);
  await swipe(-160);
  expect(onMeaning()).toBe(true);
  /* Not far enough: it stays. */
  await swipe(20);
  expect(onMeaning()).toBe(true);
  await swipe(160);
  expect(onMeaning()).toBe(false);
  /* A quick short flick counts, both ways. */
  await swipe(-30, -900);
  expect(onMeaning()).toBe(true);
  await swipe(30, 900);
  expect(onMeaning()).toBe(false);
  /* Nothing before the ayah. */
  await swipe(160);
  expect(onMeaning()).toBe(false);
});

it("goes there and back by the buttons too", async () => {
  await render(<TodayCard at={{ surah: 25, ayah: 74 }} onClose={jest.fn()} onRead={jest.fn()} />);
  await fireEvent.press(screen.getByLabelText("What it means"));
  expect(onMeaning()).toBe(true);
  await fireEvent.press(screen.getByLabelText("Back to the ayah"));
  expect(onMeaning()).toBe(false);
});
