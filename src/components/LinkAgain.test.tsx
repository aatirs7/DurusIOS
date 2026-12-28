import { act, render } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";

import { useSession } from "@/state/session";

import { LinkAgain } from "./LinkAgain";

const mockPush = jest.fn();
let mockPath = "/home";
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), usePathname: () => mockPath }));

const os = Platform.OS;
const ask = jest.spyOn(Linking, "getInitialURL");
beforeEach(() => {
  mockPush.mockClear();
  ask.mockReset();
  mockPath = "/home";
  useSession.setState({ onboardedAt: 1 } as never);
});
afterEach(() => {
  Platform.OS = os;
});

const open = async (url: string | null) => {
  ask.mockResolvedValue(url);
  const w = await render(<LinkAgain />);
  await act(async () => undefined);
  return w;
};

it("does nothing on iPhone", async () => {
  Platform.OS = "ios";
  await open("durus://surah/18");
  await open("durus://surah/18");
  expect(ask).not.toHaveBeenCalled();
  expect(mockPush).not.toHaveBeenCalled();
});

it("on Android leaves the first window's link to the router, and follows the next ones", async () => {
  Platform.OS = "android";
  await (await open("durus://surah/1")).unmount();
  expect(mockPush).not.toHaveBeenCalled();
  await (await open("durus://surah/18")).unmount();
  expect(mockPush.mock.calls).toEqual([["/surah/18"]]);
  /* Opened from its icon: the page that was in front stays. */
  mockPush.mockClear();
  await (await open(null)).unmount();
  /* Already on that page. */
  mockPath = "/surah/18";
  await (await open("durus:///surah/18")).unmount();
  /* Another app's address, such as a sign in coming back. */
  await (await open("https://example.com/x")).unmount();
  expect(mockPush).not.toHaveBeenCalled();
});
