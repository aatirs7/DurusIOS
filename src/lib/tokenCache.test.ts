import * as SecureStore from "expo-secure-store";
import { AppState } from "react-native";

import { tokenCache } from "./tokenCache";

/* A locked phone must never cost somebody their sign in. */
jest.mock("expo-secure-store", () => ({ AFTER_FIRST_UNLOCK: 0, getItemAsync: jest.fn(), setItemAsync: jest.fn(async () => {}), deleteItemAsync: jest.fn() }));
const get = SecureStore.getItemAsync as jest.Mock;
const set = SecureStore.setItemAsync as jest.Mock;

let listeners: ((s: string) => void)[] = [];
const phone = (state: string) => {
  Object.defineProperty(AppState, "currentState", { value: state, configurable: true, writable: true });
  for (const f of [...listeners]) f(state);
};
beforeEach(() => {
  listeners = [];
  get.mockReset();
  set.mockClear();
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, f: (s: string) => void) => {
    listeners.push(f);
    return { remove: () => void (listeners = listeners.filter((x) => x !== f)) };
  }) as never);
  phone("active");
});

it("waits for the phone to be opened instead of saying there is no token", async () => {
  phone("background");
  get.mockRejectedValue(new Error("interaction not allowed"));
  let answer: string | null | undefined;
  const asked = tokenCache.getToken("k").then((t) => (answer = t));
  await new Promise((r) => setTimeout(r, 20));
  expect(answer).toBeUndefined();
  get.mockReset();
  get.mockResolvedValue("token");
  phone("active");
  await asked;
  expect(answer).toBe("token");
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
});

it("still finds a token saved by an earlier version", async () => {
  get.mockImplementation(async (_: string, o?: unknown) => (o ? null : "old"));
  expect(await tokenCache.getToken("k")).toBe("old");
});

it("gives up, deleting nothing, when it can never be read", async () => {
  get.mockRejectedValue(new Error("corrupt"));
  expect(await tokenCache.getToken("k")).toBeNull();
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
});

it("saves where a locked phone can read it", async () => {
  await tokenCache.saveToken("k", "v");
  expect(set).toHaveBeenCalledWith("k", "v", { keychainService: "durus-session", keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
});
