import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react-native";
import { AppState, Image } from "react-native";

import { FETCH_MS, type Now } from "./launchUpdate";
import { SOON_MS, useLiveUpdates, useUpdateSplash } from "./updates";

const idle = { isStartupProcedureRunning: false, isUpdateAvailable: false, isUpdatePending: false, isDownloading: false, isRestarting: false } as Now;
const here = { ...idle, isUpdatePending: true, downloadedManifest: { id: "new" } } as Now;

const mockCheck = jest.fn();
const mockFetch = jest.fn();
const mockReload = jest.fn();
const mockLib = { isEnabled: true, updateId: "old", latestContext: null as unknown as Now, checkForUpdateAsync: () => mockCheck(), fetchUpdateAsync: () => mockFetch(), reloadAsync: (o: unknown) => mockReload(o) };
jest.mock("expo-updates", () => mockLib);
let mockPlaying = false;
jest.mock("@/lib/recitation", () => ({ getRecitation: () => (mockPlaying ? { playing: true } : null) }));

const g = globalThis as { __DEV__?: boolean };
const after = <T,>(ms: number, v: T) => () => new Promise<T>((r) => setTimeout(() => r(v), ms));
const pass = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
let say: (s: string) => void;

beforeEach(async () => {
  jest.useFakeTimers();
  g.__DEV__ = false;
  mockPlaying = false;
  mockLib.latestContext = idle;
  mockCheck.mockReset().mockImplementation(after(300, { isAvailable: true, manifest: { id: "new" } }));
  mockFetch.mockReset().mockImplementation(after(1000, { isNew: true, manifest: { id: "new" } }));
  mockReload.mockReset().mockResolvedValue(undefined);
  await AsyncStorage.clear();
  Image.resolveAssetSource = () => ({ uri: "file:///splash.png", width: 1000, height: 700, scale: 1 });
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, f) => {
    say = f as (s: string) => void;
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  g.__DEV__ = true;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function open(path = "/home") {
  const at = { current: path };
  const r = await renderHook(() => {
    useLiveUpdates(at);
    return useUpdateSplash();
  });
  await pass(120_000);
  return { at, splash: () => r.result.current };
}
async function comeBack(away = 30_000) {
  await act(async () => say("background"));
  await pass(away);
  await act(async () => say("active"));
  await pass(1);
}

it("puts the splash up for an update found on coming back, and starts again into it", async () => {
  const { splash } = await open();
  await comeBack();
  expect(splash()).toBe(false);
  await pass(400);
  expect(splash()).toBe(true);
  expect(mockReload).not.toHaveBeenCalled();
  await pass(1000);
  expect(mockReload).toHaveBeenCalledTimes(1);
  /* Still up until the restart takes over. */
  expect(splash()).toBe(true);
});

it("uses one already here at once, without looking", async () => {
  await open();
  mockLib.latestContext = here;
  await comeBack();
  expect(mockReload).toHaveBeenCalledTimes(1);
  expect(mockCheck).not.toHaveBeenCalled();
});

it("no splash when there is nothing new, or offline", async () => {
  const { splash } = await open();
  mockCheck.mockImplementation(after(300, { isAvailable: false }));
  await comeBack();
  await pass(400);
  expect(splash()).toBe(false);
  mockCheck.mockRejectedValue(new Error("offline"));
  await comeBack(70_000);
  await pass(400);
  expect(mockCheck).toHaveBeenCalledTimes(2);
  expect(splash()).toBe(false);
  expect(mockFetch).not.toHaveBeenCalled();
});

it("late word is only fetched, and used on the next return", async () => {
  const { splash } = await open();
  mockCheck.mockImplementation(after(SOON_MS + 500, { isAvailable: true, manifest: { id: "new" } }));
  await comeBack();
  await pass(SOON_MS + 2000);
  expect(splash()).toBe(false);
  expect(mockFetch).toHaveBeenCalledTimes(1);
  expect(mockReload).not.toHaveBeenCalled();
  mockLib.latestContext = here;
  await comeBack();
  expect(mockReload).toHaveBeenCalledTimes(1);
});

it("a slow update gives Durus back, and does not restart it afterwards", async () => {
  const { splash } = await open();
  mockFetch.mockImplementation(after(FETCH_MS + 5000, { isNew: true, manifest: { id: "new" } }));
  await comeBack();
  await pass(500);
  expect(splash()).toBe(true);
  await pass(FETCH_MS);
  expect(splash()).toBe(false);
  await pass(6000);
  expect(mockReload).not.toHaveBeenCalled();
});

it("leaves a drill, a recitation and a quick glance away alone", async () => {
  const { at, splash } = await open("/review");
  await comeBack();
  await pass(5000);
  at.current = "/home";
  mockPlaying = true;
  await comeBack(70_000);
  await pass(5000);
  mockPlaying = false;
  mockLib.latestContext = here;
  await comeBack(3000);
  await pass(5000);
  expect(splash()).toBe(false);
  expect(mockReload).not.toHaveBeenCalled();
});

it("one that would not start never brings the splash back, and Durus goes on", async () => {
  const { splash } = await open();
  mockReload.mockRejectedValue(new Error("no"));
  await comeBack();
  await pass(2000);
  expect(mockReload).toHaveBeenCalledTimes(1);
  expect(splash()).toBe(false);
  await comeBack(70_000);
  await pass(350);
  expect(splash()).toBe(false);
  await pass(2000);
  expect(mockReload).toHaveBeenCalledTimes(1);
});
