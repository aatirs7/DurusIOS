import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render } from "@testing-library/react-native";
import { AppState } from "react-native";

import { usePrefs } from "@/state/prefs";

import { PlaceKeeper } from "./PlaceKeeper";

let mockPath = "/";
const mockGo = jest.fn();
const mockRouter = { navigate: (p: string) => mockGo(p), push: (p: string) => mockGo(p) };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, usePathname: () => mockPath }));

const NOW = new Date("2026-12-28T12:00:00Z").getTime();
let listener: (s: string) => void = () => {};
const store = (v: object) => AsyncStorage.setItem("durus:place", JSON.stringify(v));
const kept = async () => JSON.parse((await AsyncStorage.getItem("durus:place")) ?? "null");
const pass = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  mockPath = "/";
  mockGo.mockClear();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, f) => {
    listener = f as (s: string) => void;
    return { remove: () => {} } as never;
  });
  await AsyncStorage.clear();
  usePrefs.setState({ _hydrated: true, lastRead: { surah: 2, ayah: 6 } });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it("goes back one step at a time, each once the last is in place", async () => {
  await store({ tab: "/read", page: "/mushaf", at: NOW - 60_000 });
  const r = await render(<PlaceKeeper />);
  await pass(300);
  expect(mockGo).not.toHaveBeenCalled();
  const to = async (p: string) => {
    mockPath = p;
    await r.rerender(<PlaceKeeper />);
    await pass(300);
  };
  await to("/home");
  expect(mockGo.mock.calls).toEqual([["/read"]]);
  await to("/read");
  await to("/surah/2");
  await to("/mushaf");
  expect(mockGo.mock.calls.map((c) => c[0].split("?")[0])).toEqual(["/read", "/surah/2", "/mushaf"]);
  await pass(1500);
  expect(await kept()).toMatchObject({ tab: "/read", page: "/mushaf" });
});

it("drops the rest when something else is opened first", async () => {
  await store({ tab: "/read", page: "/surah/2", at: NOW });
  const r = await render(<PlaceKeeper />);
  for (const p of ["/home", "/adhkar/morning", "/read"]) {
    mockPath = p;
    await r.rerender(<PlaceKeeper />);
    await pass(300);
  }
  expect(mockGo.mock.calls).toEqual([["/read"]]);
});

it("leaves alone a launch that already leads somewhere", async () => {
  await store({ tab: "/read", page: "/surah/2", at: NOW });
  mockPath = "/adhkar/morning";
  await render(<PlaceKeeper />);
  await pass(400);
  expect(mockGo).not.toHaveBeenCalled();
});

it("counts the hour from leaving", async () => {
  mockPath = "/surah/2";
  await render(<PlaceKeeper />);
  await pass(400);
  await pass(3 * 60 * 60_000);
  await act(async () => listener("background"));
  expect((await kept()).at).toBeGreaterThan(NOW + 2 * 60 * 60_000);
});
