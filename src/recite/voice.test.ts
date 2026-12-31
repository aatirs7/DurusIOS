import { phrases, startVoice } from "./voice";

/* Voice search across pauses (owner, 31 Dec: a two second pause ended it, and the rest had to be typed). */
type Fn = (e: never) => void;
const mockOn: Record<string, Fn> = {};
const mockM = {
  requestPermissionsAsync: async () => ({ granted: true }),
  supportsOnDeviceRecognition: () => true,
  addListener: (k: string, f: Fn) => ((mockOn[k] = f), { remove: () => delete mockOn[k] }),
  start: jest.fn(),
  stop: jest.fn(),
  abort: jest.fn(),
};
jest.mock("expo-speech-recognition", () => ({ ExpoSpeechRecognitionModule: mockM }));
jest.mock("@/lib/wordAudio", () => ({ setMicOpen: jest.fn() }));

const say = (t: string, isFinal = false) => mockOn.result?.({ results: [{ transcript: t }], isFinal } as never);
beforeEach(() => {
  jest.useFakeTimers();
  mockM.start.mockClear();
  mockM.stop.mockClear();
});
afterEach(() => jest.useRealTimers());

it("goes on after a pause, adding to what was said, and stops itself only once it is really quiet", async () => {
  const onText = jest.fn();
  const onEnd = jest.fn();
  await startVoice({ onText, onEnd });
  expect(mockM.start).toHaveBeenCalledWith(expect.objectContaining({ continuous: true }));
  jest.advanceTimersByTime(6000);
  say("the ayah about");
  say("The ayah about", true);
  jest.advanceTimersByTime(4000);
  expect(mockM.stop).not.toHaveBeenCalled();
  say(" hardship and");
  say(" hardship and ease", true);
  expect(onText).toHaveBeenLastCalledWith("The ayah about hardship and ease", true);
  jest.advanceTimersByTime(4900);
  expect(mockM.stop).not.toHaveBeenCalled();
  jest.advanceTimersByTime(200);
  expect(mockM.stop).toHaveBeenCalledTimes(1);
  mockOn.end?.(undefined as never);
  expect(onEnd).toHaveBeenCalledTimes(1);
});

it("gives up when nothing is said, and leaves no timer behind once cancelled", async () => {
  await startVoice({ onText: jest.fn(), onEnd: jest.fn() });
  jest.advanceTimersByTime(10100);
  expect(mockM.stop).toHaveBeenCalledTimes(1);
  mockM.stop.mockClear();
  mockOn.end?.(undefined as never);
  const v = await startVoice({ onText: jest.fn(), onEnd: jest.fn() });
  v!.cancel();
  jest.advanceTimersByTime(20000);
  expect(mockM.stop).not.toHaveBeenCalled();
});

it("never says a phrase twice when the end repeats it", () => {
  const a = phrases();
  a("mercy", true);
  expect(a("of Allah", true)).toBe("mercy of Allah");
  expect(a("of Allah", true)).toBe("mercy of Allah");
  expect(a("Mercy of Allah.", true)).toBe("Mercy of Allah.");
  expect(a("", true)).toBe("Mercy of Allah.");
  /* Older iPhones send everything again each time, longer. */
  const b = phrases();
  b("patience", false);
  b("patience in", false);
  expect(b("patience in hardship", true)).toBe("patience in hardship");
});
