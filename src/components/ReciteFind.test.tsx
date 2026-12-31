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

/* Dictation: what the test says, and when it ends. */
let mockSpeak = false;
jest.mock("@/recite/native", () => ({ canRecite: () => true, canSpeak: () => mockSpeak }));
type H = { onText(t: string, f: boolean): void; onEnd(e?: string): void };
const mockVoices: { h: H; stop: jest.Mock; cancel: jest.Mock }[] = [];
jest.mock("@/recite/voice", () => ({
  startVoice: jest.fn(async (h: H) => {
    const v = { h, stop: jest.fn(() => h.onEnd()), cancel: jest.fn(() => h.onEnd("cancelled")) };
    mockVoices.push(v);
    return v;
  }),
}));

beforeEach(() => {
  mockSpeak = false;
  mockVoices.length = 0;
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
    await render(<ReciteFind visible={false} onClose={() => {}} onOpen={() => {}} onDescribe={() => {}} />);
    expect(screen.queryByText("Recite to find")).toBeNull();
    expect(mockRecite.start).not.toHaveBeenCalled();
  });

  it("listens as it opens, and lets go of the mic when closed", async () => {
    const onClose = jest.fn();
    await render(<ReciteFind visible onClose={onClose} onOpen={() => {}} onDescribe={() => {}} />);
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
    await render(<ReciteFind visible onClose={() => {}} onOpen={() => {}} onDescribe={() => {}} />);
    expect(screen.getByText("Allow the microphone for Durus in Settings to recite.")).toBeTruthy();
  });

  it("grows to show what it found, and opens the reader there", async () => {
    mockRecite.phase = "listening";
    mockRecite.tracker = "locked";
    mockRecite.word = { surah: 112, ayah: 1, word: 2 };
    const onOpen = jest.fn();
    await render(<ReciteFind visible onClose={() => {}} onOpen={onOpen} onDescribe={() => {}} />);
    expect(screen.getByText("Found it. Keep going, or open it.")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText("Open at 112:1"));
    });
    expect(onOpen).toHaveBeenCalledWith(112, 1);
    expect(mockRecite.stop).toHaveBeenCalled();
  });

  describe("Describe", () => {
    const tap = (label: string) => act(async () => void fireEvent.press(screen.getByText(label)));
    const open = async (onDescribe = jest.fn()) => {
      mockSpeak = true;
      const v = await render(<ReciteFind visible onClose={() => {}} onOpen={() => {}} onDescribe={onDescribe} />);
      return { onDescribe, v };
    };

    it("is not offered by a build without dictation", async () => {
      await render(<ReciteFind visible onClose={() => {}} onOpen={() => {}} onDescribe={() => {}} />);
      expect(screen.queryByText("Describe")).toBeNull();
    });

    it("lets the reciting listener go of the microphone before it takes it", async () => {
      await open();
      let free = () => undefined as void;
      mockRecite.stop.mockImplementationOnce(() => new Promise((r) => (free = () => r(undefined))));
      await tap("Describe");
      expect(mockVoices).toHaveLength(0);
      await act(async () => free());
      expect(mockVoices).toHaveLength(1);
    });

    it("shows the words, and searches for them once the talking stops, once", async () => {
      const { onDescribe } = await open();
      await tap("Describe");
      await act(async () => mockVoices[0].h.onText("the ayah about patience", false));
      expect(screen.getByText("the ayah about patience")).toBeTruthy();
      expect(onDescribe).not.toHaveBeenCalled();
      await act(async () => mockVoices[0].h.onEnd());
      expect(onDescribe.mock.calls).toEqual([["the ayah about patience"]]);
    });

    it("searches at once when asked to, and lets go when the page closes", async () => {
      const { onDescribe, v } = await open();
      await tap("Describe");
      await act(async () => mockVoices[0].h.onText("mercy", false));
      await tap("Search");
      await act(async () => void v.rerender(<ReciteFind visible={false} onClose={() => {}} onOpen={() => {}} onDescribe={onDescribe} />));
      expect(mockVoices[0].cancel).toHaveBeenCalled();
      expect(onDescribe.mock.calls).toEqual([["mercy"]]);
    });

    it("goes back to reciting, dropping what was said", async () => {
      const { onDescribe } = await open();
      await tap("Describe");
      await act(async () => mockVoices[0].h.onText("mercy", false));
      mockRecite.start.mockClear();
      await tap("Recite");
      expect(mockVoices[0].cancel).toHaveBeenCalled();
      expect(mockRecite.start).toHaveBeenCalledTimes(1);
      expect(onDescribe).not.toHaveBeenCalled();
    });

    it("says what to do when it is not allowed, and stays put when nothing was said", async () => {
      const { onDescribe } = await open();
      await tap("Describe");
      await act(async () => mockVoices[0].h.onEnd("permission"));
      expect(screen.getByText(/Allow the microphone and speech recognition/)).toBeTruthy();
      await act(async () => void fireEvent.press(screen.getByLabelText("Start listening")));
      await act(async () => mockVoices[1].h.onEnd("silence"));
      expect(screen.getByText("Tap the orb and say what the ayah is about")).toBeTruthy();
      expect(onDescribe).not.toHaveBeenCalled();
    });
  });
});
