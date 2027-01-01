import { act, fireEvent, render, screen } from "@testing-library/react-native";

import Barakah from "@/app/(tabs)/barakah";
import AdhkarWalk from "@/app/adhkar/[time]";
import { adhkarOn } from "@/barakah/adhkar";
import { aloudGate } from "@/recite/aloud";
import { localToday, useBarakah } from "@/state/barakah";

jest.mock("expo-router", () => ({
  useFocusEffect: () => {},
  useSegments: () => [],
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  usePathname: () => "/barakah",
  useLocalSearchParams: () => ({ time: "morning" }),
}));
jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
let mockMine = true;
jest.mock("@/wrapped/store", () => ({ ...jest.requireActual("@/wrapped/store"), useMayPreview: () => mockMine }));
let mockCan = true;
jest.mock("@/recite/native", () => ({ canRecite: () => mockCan, canSpeak: () => false }));
jest.mock("@/recite/model", () => ({ ...jest.requireActual("@/recite/model"), useModelState: () => ({ kind: "ready" }) }));
let mockSaid: (id: string) => void = () => undefined;
const mockTally = { phase: "off", error: null, level: { value: 0 }, start: jest.fn(async () => undefined), stop: jest.fn(async () => undefined), expect: jest.fn() };
jest.mock("@/recite/useTally", () => ({
  useTally: (f: (id: string) => void) => {
    mockSaid = f;
    return mockTally;
  },
}));

const today = localToday();
beforeEach(() => {
  mockCan = true;
  mockMine = true;
  mockTally.phase = "off";
  mockTally.start.mockClear();
  mockTally.expect.mockClear();
  useBarakah.setState({ _hydrated: true, events: [], tracked: ["istighfar", "salawat", "rawatib"], since: today, adhkarRun: null } as never);
});

describe("counting aloud in Barakah", () => {
  it("adds what was heard to the square's count, once", async () => {
    useBarakah.getState().log(today, "istighfar", 10);
    await render(<Barakah />);
    /* Only on the two that are said. */
    expect(screen.getAllByLabelText(/listen and count/)).toHaveLength(2);
    await act(async () => void fireEvent.press(screen.getByLabelText("Dhikr, listen and count")));
    expect(useBarakah.getState().events).toHaveLength(1);
    await act(async () => {
      for (let k = 0; k < 40; k++) mockSaid("takbir");
    });
    await act(async () => void fireEvent.press(screen.getByText("Done")));
    const { events } = useBarakah.getState();
    expect(events).toHaveLength(2);
    expect(events.at(-1)).toMatchObject({ practiceId: "istighfar", value: 50, day: today });
  });

  it("is not offered by a build that cannot listen", async () => {
    mockCan = false;
    await render(<Barakah />);
    expect(screen.queryAllByLabelText(/listen and count/)).toHaveLength(0);
  });
});

describe("who sees it", () => {
  const look = async () => {
    mockMine = false;
    await render(<Barakah />);
    const squares = screen.queryAllByLabelText(/listen and count/).length;
    await screen.unmount();
    await render(<AdhkarWalk />);
    return [squares, screen.queryAllByLabelText("Listen and count").length];
  };
  it("is everyone", async () => {
    expect(await look()).toEqual([2, 1]);
  });
  it("can be taken back to the owner only", async () => {
    aloudGate.everyone = false;
    try {
      expect(await look()).toEqual([0, 0]);
    } finally {
      aloudGate.everyone = true;
    }
  });
});

describe("counting aloud in the adhkar", () => {
  it("counts what is said, turns the page, and listens for the next", async () => {
    jest.useFakeTimers();
    try {
      const [first, second] = adhkarOn("morning", today).list;
      await render(<AdhkarWalk />);
      await act(async () => void fireEvent.press(screen.getByLabelText("Listen and count")));
      expect(mockTally.start).toHaveBeenCalledWith([expect.objectContaining({ id: first.id })]);
      /* Something else heard changes nothing. */
      await act(async () => mockSaid(second.id));
      expect(screen.getByText(/^1 of /)).toBeTruthy();
      await act(async () => {
        /* All at once, before anything is drawn. */
        for (let k = 0; k < first.repeat; k++) mockSaid(first.id);
      });
      await act(async () => void jest.advanceTimersByTime(500));
      expect(screen.getByText(/^2 of /)).toBeTruthy();
      expect(mockTally.expect).toHaveBeenLastCalledWith([expect.objectContaining({ id: second.id })]);
    } finally {
      jest.useRealTimers();
    }
  });
});
