import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { claimFullScreen, resetFullScreen } from "@/lib/fullScreen";
import { noteSignedOutByHand } from "@/lib/signBack";

import { SignBackAsk } from "./SignBackAsk";

let mockAuth = { isLoaded: true, isSignedIn: false };
let mockHad: () => boolean = () => true;
let mockPath = "/home";
const mockPush = jest.fn();
jest.mock("@clerk/clerk-expo", () => ({ useAuth: () => mockAuth }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), usePathname: () => mockPath }));
jest.mock("@/data/client", () => ({ db: {} }));
jest.mock("@/data/session", () => ({ hadAccount: () => mockHad() }));

const TITLE = "Please sign back in";
beforeEach(async () => {
  jest.useFakeTimers({ now: new Date("2026-12-28T12:00:00Z") });
  mockAuth = { isLoaded: true, isSignedIn: false };
  mockHad = () => true;
  mockPath = "/home";
  mockPush.mockClear();
  resetFullScreen();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

const show = async () => {
  const r = await render(<SignBackAsk />);
  await act(async () => {
    jest.advanceTimersByTime(2300);
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
  return r;
};

it("asks someone who was signed out, and takes them to sign in", async () => {
  await show();
  expect(screen.getByText(TITLE)).toBeTruthy();
  await fireEvent.press(screen.getByText("Sign in"));
  expect(mockPush).toHaveBeenCalledWith("/sign-in");
  expect(screen.queryByText(TITLE)).toBeNull();
});

it("is not asked twice the same day", async () => {
  const r = await show();
  await fireEvent.press(screen.getByText("Not now"));
  await r.unmount();
  resetFullScreen();
  await show();
  expect(screen.queryByText(TITLE)).toBeNull();
});

it("comes back if an update restarted the app before it was answered", async () => {
  const r = await show();
  expect(screen.getByText(TITLE)).toBeTruthy();
  await r.unmount();
  resetFullScreen();
  await show();
  expect(screen.getByText(TITLE)).toBeTruthy();
});

it.each([
  ["signed in", () => (mockAuth = { isLoaded: true, isSignedIn: true })],
  ["not known yet, or offline", () => (mockAuth = { isLoaded: false, isSignedIn: false })],
  ["never had an account", () => (mockHad = () => false)],
  ["the phone's record cannot be read", () => (mockHad = () => { throw new Error("db"); })],
  ["in the middle of something", () => (mockPath = "/surah/2")],
  ["another full screen came up", () => claimFullScreen()],
  ["signed out by hand", () => noteSignedOutByHand()],
])("stays away: %s", async (_, set) => {
  await set();
  await show();
  expect(screen.queryByText(TITLE)).toBeNull();
});
