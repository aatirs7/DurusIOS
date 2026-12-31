import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { DhikrListen } from "./DhikrListen";

let mockSaid: (id: string) => void = () => undefined;
const mockTally = { phase: "on", error: null as string | null, level: { value: 0 }, start: jest.fn(async () => undefined), stop: jest.fn(async () => undefined), expect: jest.fn() };
jest.mock("@/recite/useTally", () => ({
  useTally: (f: (id: string) => void) => {
    mockSaid = f;
    return mockTally;
  },
}));
let mockModel = "ready";
jest.mock("@/recite/model", () => ({ ...jest.requireActual("@/recite/model"), useModelState: () => ({ kind: mockModel }) }));
jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const say = (id: string, n = 1) =>
  act(async () => {
    for (let k = 0; k < n; k++) mockSaid(id);
  });
beforeEach(() => {
  mockModel = "ready";
  mockTally.phase = "on";
  mockTally.error = null;
  mockTally.start.mockClear();
  mockTally.stop.mockClear();
});

describe("listen to count", () => {
  it("counts on from today's number and hands over only what was added", async () => {
    const onDone = jest.fn();
    await render(<DhikrListen visible title="Istighfar" before={7} onDone={onDone} />);
    expect(mockTally.start).toHaveBeenCalledTimes(1);
    await say("istighfar", 40);
    expect(screen.getByText("47")).toBeTruthy();
    expect(screen.getByText("Astaghfirullah")).toBeTruthy();
    await act(async () => void fireEvent.press(screen.getByLabelText("Take one away")));
    expect(screen.getByText("46")).toBeTruthy();
    await act(async () => void fireEvent.press(screen.getByText("Done")));
    expect(mockTally.stop).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith(39);
  });

  it("counts any phrase, and says how many of each when there are several", async () => {
    await render(<DhikrListen visible title="Istighfar" before={0} onDone={() => undefined} />);
    await say("takbir", 34);
    await say("subhan", 33);
    expect(screen.getByText("67")).toBeTruthy();
    expect(screen.getByText("Allahu akbar 34, SubhanAllah 33")).toBeTruthy();
  });

  it("still hands the count over when it goes away without Done, once", async () => {
    const onDone = jest.fn();
    const v = await render(<DhikrListen visible title="Istighfar" before={0} onDone={onDone} />);
    await say("istighfar", 5);
    await act(async () => void v.unmount());
    expect(onDone.mock.calls).toEqual([[5]]);
  });

  it("never goes below nothing", async () => {
    await render(<DhikrListen visible title="Istighfar" before={1} onDone={() => undefined} />);
    for (let k = 0; k < 3; k++) await act(async () => void fireEvent.press(screen.getByLabelText("Take one away")));
    expect(screen.getByText("0")).toBeTruthy();
  });

  it("offers the download and does not touch the microphone while the model is not there", async () => {
    mockModel = "missing";
    await render(<DhikrListen visible title="Istighfar" before={0} onDone={() => undefined} />);
    expect(mockTally.start).not.toHaveBeenCalled();
    expect(screen.getByText("Durus can listen as you recite.")).toBeTruthy();
  });

  it("says what to do when the microphone is not allowed", async () => {
    mockTally.phase = "denied";
    await render(<DhikrListen visible title="Istighfar" before={0} onDone={() => undefined} />);
    expect(screen.getByText(/Allow the microphone for Durus in Settings/)).toBeTruthy();
  });
});
