import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { GARDEN_STYLES, Garden } from "./Tour";
import { STORY } from "./heroes";

/* The Garden tour: five pages, one per tab, each with its tab's line and hero; the last Next is Get started. */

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

  it.each(GARDEN_STYLES.map((x) => x.value))("%s look walks the five tabs and finishes on Get started", async (look) => {
    const onDone = jest.fn();
    await render(<Garden look={look} onDone={onDone} />);
    /* The first three looks carry the live demo; the quiet three do not. */
    expect(screen.queryByTestId("garden-window") !== null).toBe(["window", "sheet", "cards"].includes(look));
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
