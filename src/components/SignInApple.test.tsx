import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { SignInPanel } from "./SignIn";

/* Apple's own sheet where the build has it, the browser where it does not or where the sheet fails. */
let mockSheet: object | null = {};
const mockOwn = jest.fn();
const mockBrowser = jest.fn();
const mockActive = jest.fn(async () => {});
jest.mock("expo", () => ({ ...jest.requireActual("expo"), requireOptionalNativeModule: (n: string) => (n === "ExpoAppleAuthentication" ? mockSheet : null) }));
jest.mock("@clerk/clerk-expo", () => ({
  useAuth: () => ({ isSignedIn: false }),
  useSSO: () => ({ startSSOFlow: mockBrowser }),
  useSignInWithApple: () => ({ startAppleAuthenticationFlow: mockOwn }),
}));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("expo-auth-session", () => ({ makeRedirectUri: () => "durus://" }));
jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: () => {}, warmUpAsync: async () => {}, coolDownAsync: async () => {} }));

const done = jest.fn();
const press = async (label: string) => {
  await render(<SignInPanel onSignedIn={done} />);
  await act(async () => void fireEvent.press(screen.getByText(label)));
};
beforeEach(() => {
  jest.clearAllMocks();
  mockSheet = {};
  mockOwn.mockResolvedValue({ createdSessionId: "own", setActive: mockActive });
  mockBrowser.mockResolvedValue({ createdSessionId: "web", setActive: mockActive });
});

it("signs in with Apple's sheet, no browser", async () => {
  await press("Continue with Apple");
  expect(mockActive).toHaveBeenCalledWith({ session: "own" });
  expect(mockBrowser).not.toHaveBeenCalled();
  expect(done).toHaveBeenCalledTimes(1);
});
it("does nothing more when the sheet is closed", async () => {
  mockOwn.mockResolvedValue({ createdSessionId: null });
  await press("Continue with Apple");
  expect(mockBrowser).not.toHaveBeenCalled();
  expect(done).not.toHaveBeenCalled();
});
it.each([
  ["the sheet fails", () => mockOwn.mockRejectedValue(new Error("no"))],
  ["the account needs another step", () => mockOwn.mockResolvedValue({ createdSessionId: null, signUp: { status: "missing_requirements" } })],
  ["the build is an older one", () => (mockSheet = null)],
])("uses the browser when %s", async (_, set) => {
  set();
  await press("Continue with Apple");
  expect(mockActive).toHaveBeenCalledWith({ session: "web" });
  expect(done).toHaveBeenCalledTimes(1);
});
it("Google always uses the browser", async () => {
  await press("Continue with Google");
  expect(mockOwn).not.toHaveBeenCalled();
  expect(mockActive).toHaveBeenCalledWith({ session: "web" });
});
