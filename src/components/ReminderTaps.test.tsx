// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore no types are installed for it
import { act, create } from "react-test-renderer";

let mockListener: ((r: unknown) => void) | null = null;
let mockLast: unknown = null;
const mockPush = jest.fn();
let mockPath = "/";
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, usePathname: () => mockPath }));
const mockRouter = { push: (p: string) => mockPush(p) };
jest.mock("expo-notifications", () => ({
  addNotificationResponseReceivedListener: (f: (r: unknown) => void) => {
    mockListener = f;
    return { remove: () => {} };
  },
  getLastNotificationResponse: () => mockLast,
  clearLastNotificationResponse: () => {
    mockLast = null;
  },
}));
let mockOnboarded: number | null = 1;
jest.mock("@/state/session", () => ({ useSession: (f: (s: unknown) => unknown) => f({ onboardedAt: mockOnboarded }) }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ReminderTaps } = require("./ReminderTaps") as typeof import("./ReminderTaps");

const tap = (identifier: string, date = 1) => ({ notification: { date, request: { identifier } } });
/* As applyReminders names them. */
const ADHKAR = "durus-slot-adhkard-6";

beforeEach(() => {
  mockPush.mockClear();
  mockLast = null;
  mockPath = "/";
  mockOnboarded = 1;
});

describe("tapping a reminder", () => {
  it("that launched the app opens the morning adhkar once Home is in place", () => {
    mockLast = tap(ADHKAR);
    const first = mockLast;
    let r!: ReturnType<typeof create>;
    act(() => void (r = create(<ReminderTaps />)));
    expect(mockPush).not.toHaveBeenCalled();
    mockPath = "/home";
    act(() => r.update(<ReminderTaps />));
    expect(mockPush.mock.calls).toEqual([["/adhkar/morning"]]);
    /* The system can hand the same tap over twice. */
    act(() => mockListener!(first));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("while the app is open goes there too; a revision reminder stays put", () => {
    mockPath = "/surah/2";
    act(() => void create(<ReminderTaps />));
    act(() => mockListener!(tap("durus-slot-d-9")));
    expect(mockPush).not.toHaveBeenCalled();
    act(() => mockListener!(tap(ADHKAR, 2)));
    expect(mockPush.mock.calls).toEqual([["/adhkar/morning"]]);
  });

  it("waits for setup to be finished", () => {
    mockOnboarded = null;
    mockPath = "/onboarding";
    mockLast = tap(ADHKAR);
    act(() => void create(<ReminderTaps />));
    expect(mockPush).not.toHaveBeenCalled();
  });
});
