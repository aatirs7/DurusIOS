import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react-native";
import { Image } from "react-native";

import { usePrefs } from "@/state/prefs";

import { CHECK_MS, FETCH_MS, nextStep, useLaunchUpdate, type Now } from "./launchUpdate";

const idle = { isStartupProcedureRunning: false, isUpdateAvailable: false, isUpdatePending: false, isDownloading: false, isRestarting: false } as Now;
const checking = { ...idle, isStartupProcedureRunning: true };
const fetching = { ...checking, isUpdateAvailable: true, isDownloading: true };
const here = { ...checking, isUpdateAvailable: true, isUpdatePending: true, downloadedManifest: { id: "new" } } as Now;

const mockReload = jest.fn(async (_: unknown) => {});
const mockHeard = new Set<(e: { context: Now }) => void>();
const mockLib = { isEnabled: true, updateId: "old", latestContext: null as unknown as Now, reloadAsync: (o: unknown) => mockReload(o), addUpdatesStateChangeListener: (f: (e: { context: Now }) => void) => (mockHeard.add(f), { remove: () => mockHeard.delete(f) }) };
jest.mock("expo-updates", () => mockLib);

const g = globalThis as { __DEV__?: boolean };
const say = async (now: Now) => {
  mockLib.latestContext = now;
  await act(async () => mockHeard.forEach((f) => f({ context: now })));
  await act(async () => jest.advanceTimersByTimeAsync(1));
};
const pass = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

beforeEach(async () => {
  jest.useFakeTimers();
  g.__DEV__ = false;
  mockHeard.clear();
  mockReload.mockReset().mockResolvedValue(undefined);
  mockLib.latestContext = checking;
  await AsyncStorage.clear();
  usePrefs.setState({ _hydrated: true, devTools: true });
  Image.resolveAssetSource = () => ({ uri: "file:///splash.png", width: 1000, height: 700, scale: 1 });
});
afterEach(() => {
  g.__DEV__ = true;
  jest.useRealTimers();
});

const start = () => renderHook(() => useLaunchUpdate(true));

it("reads what iOS says about the update", () => {
  expect(nextStep(idle, "old")).toBe("open");
  expect(nextStep(checking, "old")).toBe("check");
  expect(nextStep(fetching, "old")).toBe("fetch");
  expect(nextStep(here, "old")).toBe("restart");
  /* Just restarted into it. */
  expect(nextStep(here, "new")).toBe("open");
  expect(nextStep({ ...here, isRestarting: true }, "old")).toBe("open");
});

it("opens as soon as there is nothing new", async () => {
  const { result } = await start();
  await pass(300);
  expect(result.current.open).toBe(false);
  await say(idle);
  expect(result.current.open).toBe(true);
  expect(result.current.waited).toBeGreaterThanOrEqual(300);
  expect(mockReload).not.toHaveBeenCalled();
});

it("opens anyway with no word from the server, and when the update is slow to come", async () => {
  const a = await start();
  await pass(CHECK_MS + 10);
  expect(a.result.current.open).toBe(true);
  await a.unmount();
  const b = await start();
  await say(fetching);
  await pass(CHECK_MS + 10);
  expect(b.result.current.open).toBe(false);
  await pass(FETCH_MS);
  expect(b.result.current.open).toBe(true);
  /* It lands after the splash has gone: nothing restarts. */
  await say(here);
  expect(mockReload).not.toHaveBeenCalled();
});

it("starts again into an update behind the splash, once, at the splash's own size", async () => {
  const a = await start();
  await say(fetching);
  await say(here);
  await say(here);
  expect(mockReload).toHaveBeenCalledTimes(1);
  expect(mockReload.mock.calls[0][0]).toMatchObject({ reloadScreenOptions: { image: { url: "file:///splash.png", width: 155, height: 109 }, spinner: { enabled: false } } });
  expect(a.result.current.open).toBe(false);
  await a.unmount();
  /* Back in the old one: it did not start, so it is not tried at every opening. */
  const b = await start();
  await pass(1);
  expect(b.result.current.open).toBe(true);
  expect(mockReload).toHaveBeenCalledTimes(1);
});

it("opens when the restart is refused, or never comes", async () => {
  mockReload.mockRejectedValueOnce(new Error("no"));
  const a = await start();
  await say(here);
  expect(a.result.current.open).toBe(true);
  await a.unmount();
  await AsyncStorage.clear();
  const b = await start();
  await say(here);
  expect(b.result.current.open).toBe(false);
  await pass(5000);
  expect(b.result.current.open).toBe(true);
});

it("is not held at all on a phone without the developer rows, for now", async () => {
  usePrefs.setState({ devTools: false });
  const { result } = await start();
  await pass(1);
  expect(result.current.open).toBe(true);
});
