import { act, render, screen } from "@testing-library/react-native";

import { MemorizeTest } from "./MemorizeTest";

/*
  Passing the test (owner, 18 Dec): "it flashes back to the page ... and then
  quickly flashes back to your recitation test and gives you the confetti".
  While the microphone closed and the engine settled, the test showed its
  opening card again. From the last word to the celebration there must be
  nothing in between.
*/

let release: (settled?: boolean) => void = () => undefined;
const mockR = {
  available: true,
  model: { kind: "ready" },
  phase: "listening" as string,
  error: null as string | null,
  stalled: null as string | null,
  level: { value: 0 },
  speaking: false,
  tracker: "locked",
  word: { surah: 112, ayah: 4, word: 5 },
  place: { surah: 112, ayah: 4, word: 5 },
  heard: { "112:1": 99, "112:2": 99, "112:3": 99, "112:4": 99 } as Record<string, number>,
  marks: [],
  shownMarks: [],
  start: jest.fn(async () => undefined),
  stop: jest.fn(() => new Promise<boolean | void>((r) => (release = r))),
  latest: () => ({ heard: {}, marks: [] }),
};
jest.mock("@/recite/useRecite", () => ({
  useRecite: () => ({ ...mockR }),
  ayahKey: (w: { surah: number; ayah: number }) => `${w.surah}:${w.ayah}`,
}));
jest.mock("@/components/ReciteModel", () => ({ ReciteModel: () => null }));
jest.mock("@/lib/rating", () => ({ maybeAskForRating: jest.fn(async () => undefined) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const OPENING = ["Recite from memory", "Tap the microphone and recite from memory."];
const noOpening = () => OPENING.forEach((t) => expect(screen.queryByText(t)).toBeNull());

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it("goes from the last word straight to the celebration", async () => {
  const range = { surah: 112, from: 1, to: 4 };
  const onDone = jest.fn();
  const view = await render(<MemorizeTest range={range} onDone={onDone} />);
  noOpening();

  /* The last word was said: after a moment to settle, the microphone is asked to stop. */
  await act(async () => void jest.advanceTimersByTime(1600));
  expect(mockR.stop).toHaveBeenCalledTimes(1);

  /* Stopping, then stopped, with the result not in yet: this is where the opening card flashed. */
  mockR.phase = "stopping";
  await view.rerender(<MemorizeTest range={range} onDone={onDone} />);
  noOpening();
  mockR.phase = "idle";
  await view.rerender(<MemorizeTest range={range} onDone={onDone} />);
  noOpening();

  await act(async () => release());
  noOpening();
  /* The whole surah: named as one, with how many are memorized now. */
  expect(screen.getByText("You memorized")).toBeTruthy();
  expect(screen.getByText("Surah Al-Ikhlaas")).toBeTruthy();
  expect(screen.getByText("1 of 114 surahs memorized")).toBeTruthy();
  expect(screen.getByText("Done")).toBeTruthy();
  expect(onDone).not.toHaveBeenCalled();
});

it("says which ayahs when it was not the whole surah", async () => {
  mockR.phase = "listening";
  mockR.stop.mockClear();
  mockR.heard = { "114:1": 99, "114:2": 99 };
  mockR.word = { surah: 114, ayah: 2, word: 2 };
  mockR.place = mockR.word;
  await render(<MemorizeTest range={{ surah: 114, from: 1, to: 2 }} onDone={jest.fn()} />);
  await act(async () => void jest.advanceTimersByTime(1600));
  await act(async () => release());
  expect(screen.queryByText("You memorized")).toBeNull();
  expect(screen.getByText("You memorized ayahs 1 to 2 of")).toBeTruthy();
  expect(screen.getByText("Surah An-Naas")).toBeTruthy();
  expect(screen.getByText("2 of 6 ayahs memorized")).toBeTruthy();
});

it("is not a pass when the engine never settled what it heard", async () => {
  mockR.phase = "listening";
  mockR.stop.mockClear();
  /* Another surah: the first test's is passed by now. */
  mockR.heard = { "113:1": 99, "113:2": 99, "113:3": 99, "113:4": 99, "113:5": 99 };
  mockR.word = { surah: 113, ayah: 5, word: 4 };
  mockR.place = mockR.word;
  const range = { surah: 113, from: 1, to: 5 };
  await render(<MemorizeTest range={range} onDone={jest.fn()} />);
  await act(async () => void jest.advanceTimersByTime(1600));
  expect(mockR.stop).toHaveBeenCalledTimes(1);
  /* The stop gave up waiting on the engine (src/recite/engine.ts). */
  await act(async () => release(false));
  expect(screen.queryByText("Done")).toBeNull();
  expect(screen.getByText("Stopped before the end.")).toBeTruthy();
});
