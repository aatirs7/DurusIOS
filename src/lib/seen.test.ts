import { act, renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";

const mockBuild = { next: true };
jest.mock("./nextBuild", () => ({ nextBuild: () => mockBuild.next }));

import { useSeen } from "./seen";

const state = (s: string) => Object.defineProperty(AppState, "currentState", { value: s, configurable: true, writable: true });

it("started behind the scenes: not seen until it is on the screen, and seen from then on", async () => {
  jest.useFakeTimers();
  state("background");
  const { result } = await renderHook(() => useSeen());
  expect(result.current).toBe(false);
  state("active");
  await act(async () => void jest.advanceTimersByTime(300));
  expect(result.current).toBe(true);
  state("background");
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(result.current).toBe(true);
  jest.useRealTimers();
});

it("an older build is never held back", async () => {
  mockBuild.next = false;
  state("background");
  const { result } = await renderHook(() => useSeen());
  expect(result.current).toBe(true);
});
