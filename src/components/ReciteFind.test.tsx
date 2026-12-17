import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ReciteFind } from "./ReciteFind";

/* A stand-in for the recitation hook: the sheet's own behaviour is what is tested here. */
const mockRecite = {
  model: { kind: "ready" },
  phase: "idle",
  error: null as string | null,
  level: { value: 0 },
  tracker: "acquiring",
  word: null as null | { surah: number; ayah: number; word: number },
  start: jest.fn(async () => undefined),
  stop: jest.fn(async () => undefined),
};
jest.mock("@/recite/useRecite", () => ({ useRecite: () => mockRecite }));
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => {
  jest.useFakeTimers();
  mockRecite.model = { kind: "ready" };
  mockRecite.phase = "idle";
  mockRecite.word = null;
  mockRecite.tracker = "acquiring";
  mockRecite.start.mockClear();
  mockRecite.stop.mockClear();
});
afterEach(() => jest.useRealTimers());

describe("ReciteFind", () => {
  it("is not drawn while closed", async () => {
    await render(<ReciteFind visible={false} onClose={() => {}} onOpen={() => {}} />);
    expect(screen.queryByText("Recite to find")).toBeNull();
    expect(mockRecite.start).not.toHaveBeenCalled();
  });

  it("listens as it opens, and lets go of the mic when closed", async () => {
    const onClose = jest.fn();
    await render(<ReciteFind visible onClose={onClose} onOpen={() => {}} />);
    expect(screen.getByText("Recite to find")).toBeTruthy();
    expect(mockRecite.start).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.press(screen.getAllByLabelText("Close").at(-1)!);
    });
    expect(mockRecite.stop).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("says when the microphone is not allowed", async () => {
    mockRecite.phase = "denied";
    await render(<ReciteFind visible onClose={() => {}} onOpen={() => {}} />);
    expect(screen.getByText("Allow the microphone for Durus in Settings to recite.")).toBeTruthy();
  });

  it("grows to show what it found, and opens the reader there", async () => {
    mockRecite.phase = "listening";
    mockRecite.tracker = "locked";
    mockRecite.word = { surah: 112, ayah: 1, word: 2 };
    const onOpen = jest.fn();
    await render(<ReciteFind visible onClose={() => {}} onOpen={onOpen} />);
    expect(screen.getByText("Found it. Keep going, or open it.")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText("Open at 112:1"));
    });
    expect(onOpen).toHaveBeenCalledWith(112, 1);
    expect(mockRecite.stop).toHaveBeenCalled();
  });
});
