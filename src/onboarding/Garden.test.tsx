import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { Garden } from "./Garden";
import { STORY } from "./heroes";

/* The Garden tour: five pages, one per tab, each with its tab's line and hero; the last Next is Get started. */
const LAYOUT = { nativeEvent: { layout: { width: 350, height: 440 } } };

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

jest.mock("react-native-gesture-handler", () => {
  const chain: Record<string, unknown> = {};
  const builder = () => new Proxy(chain, { get: () => () => builder() });
  return {
    GestureDetector: ({ children }: { children: React.ReactNode }) => children,
    Gesture: { Tap: builder, LongPress: builder, Pan: builder, Exclusive: () => ({}) },
  };
});

describe("garden tour", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("walks the five tabs and finishes on Get started", async () => {
    const onDone = jest.fn();
    await render(<Garden onDone={onDone} />);
    await fireEvent(screen.getByTestId("garden-window"), "layout", LAYOUT);
    for (let i = 0; i < STORY.length; i++) {
      expect(screen.getByText(STORY[i].line)).toBeTruthy();
      const last = i === STORY.length - 1;
      await act(async () => {
        fireEvent.press(screen.getByLabelText(last ? "Get started" : "Next"));
        jest.advanceTimersByTime(50);
      });
    }
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
