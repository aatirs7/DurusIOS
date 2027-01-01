import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform } from "react-native";

import { localToday, useBarakah } from "@/state/barakah";
import { usePrayer } from "@/state/prayer";
import { usePrefs } from "@/state/prefs";

import type { Snapshot } from "./payload";
import { useWatchStore } from "./store";
import { startWatch } from "./sync";

let mockNative: unknown = null;
jest.mock("expo", () => ({ requireOptionalNativeModule: (name: string) => (name === "DurusWatch" ? mockNative : null) }));

const stores = [useBarakah, usePrefs, usePrayer, useWatchStore];

function bridge(state = { supported: true, activated: true, paired: true, installed: true }) {
  const out: Snapshot[] = [];
  const ears = new Set<(e: { json: string }) => void>();
  mockNative = {
    isSupported: () => true,
    getState: () => state,
    updateContext: (json: string) => (out.push(JSON.parse(json)), true),
    send: () => true,
    addListener: (_: string, f: (e: { json: string }) => void) => (ears.add(f), { remove: () => ears.delete(f) }),
  };
  return { out, ears, say: (m: unknown) => ears.forEach((f) => f({ json: JSON.stringify(m) })) };
}

const settle = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const count = (id: string, n: number) => ({ id, day: localToday(), n, at: Date.now() });
let stop = () => {};

beforeEach(async () => {
  jest.useFakeTimers();
  Platform.OS = "ios";
  await Promise.all(stores.map((s) => s.persist.rehydrate()));
  useBarakah.setState({ events: [] });
  usePrefs.setState({ lastRead: null, surahPos: {} });
  usePrayer.setState({ place: null });
  useWatchStore.setState({ readAt: 0 });
  await settle();
});
afterEach(() => {
  stop();
  stop = () => {};
  mockNative = null;
  jest.useRealTimers();
});

it("does nothing without the bridge: Android, and older iPhone builds", () => {
  const listen = AppState.addEventListener as jest.Mock;
  listen.mockClear();
  startWatch()();
  const b = bridge();
  Platform.OS = "android";
  startWatch()();
  expect(listen).not.toHaveBeenCalled();
  expect(b.ears.size).toBe(0);
});

it("adds a count once, and names it back with the total it is in", async () => {
  const b = bridge();
  stop = startWatch();
  await settle();
  useBarakah.getState().log(localToday(), "istighfar", 10);
  b.say({ t: "counts", items: [count("a", 33)] });
  await settle(3000);
  expect(b.out.at(-1)).toMatchObject({ dhikr: { total: 43 }, acks: ["a"] });
  /* Sent again because the answer was missed: not added, but answered again. */
  const before = b.out.length;
  b.say({ t: "counts", items: [count("a", 33)] });
  await settle(3000);
  expect(b.out.length).toBeGreaterThan(before);
  expect(b.out.at(-1)).toMatchObject({ dhikr: { total: 43 }, acks: ["a"] });
});

it("does not name a count back until it is saved on the phone", async () => {
  const b = bridge();
  stop = startWatch();
  await settle(2000);
  const read = AsyncStorage.getItem as jest.Mock;
  const real = read.getMockImplementation()!;
  read.mockResolvedValue("{}");
  b.say({ t: "counts", items: [count("a", 5)] });
  await settle(10_000);
  expect(b.out.some((s) => s.acks.includes("a"))).toBe(false);
  read.mockImplementation(real);
  b.say({ t: "counts", items: [count("a", 5)] });
  await settle(10_000);
  expect(b.out.at(-1)).toMatchObject({ dhikr: { total: 5 }, acks: ["a"] });
});

it("carries on from wherever reading was last, either way", async () => {
  const b = bridge();
  stop = startWatch();
  await settle();
  usePrefs.getState().setLastRead({ surah: 18, ayah: 10 });
  await settle(3000);
  const here = b.out.at(-1)!.read!;
  expect(here).toMatchObject({ surah: 18, ayah: 10 });
  /* Older than the phone's: passed over. */
  b.say({ t: "read", surah: 2, ayah: 5, at: here.at - 1 });
  expect(usePrefs.getState().lastRead).toEqual({ surah: 18, ayah: 10 });
  await settle(5000);
  const at = Date.now();
  b.say({ t: "read", surah: 2, ayah: 255, at });
  expect(usePrefs.getState().lastRead).toEqual({ surah: 2, ayah: 255 });
  await settle(3000);
  expect(b.out.at(-1)!.read).toEqual({ surah: 2, ayah: 255, at });
});

it("says nothing when nothing changed, and nothing at all with no watch app", async () => {
  const b = bridge();
  stop = startWatch();
  await settle(3000);
  const n = b.out.length;
  expect(n).toBe(1);
  usePrefs.setState({ name: "x" });
  usePrayer.setState({ live: true });
  await settle(3000);
  expect(b.out).toHaveLength(n);
  stop();
  const none = bridge({ supported: true, activated: true, paired: true, installed: false });
  stop = startWatch();
  await settle(3000);
  expect(none.out).toHaveLength(0);
});

it("listens only once the stores have loaded", async () => {
  const b = bridge();
  useBarakah.setState({ _hydrated: false });
  stop = startWatch();
  await settle(2000);
  expect(b.ears.size).toBe(0);
  useBarakah.getState().markHydrated();
  await settle(2000);
  expect(b.ears.size).toBe(1);
  expect(b.out).toHaveLength(1);
});
