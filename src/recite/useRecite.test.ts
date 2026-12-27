import { act, renderHook } from "@testing-library/react-native";

import { useRecite } from "./useRecite";

/*
  Stopping while the microphone is still opening (closing Recite to find the
  moment it opens) must still let go of the microphone once it lands.
*/

let land: ((l: { stop: jest.Mock }) => void) | null = null;
const mockListen = jest.fn(() => new Promise((r) => (land = r)));
jest.mock("./engine", () => ({ listen: (_p: unknown, _e: unknown, _l: unknown, o: unknown) => (mockListen as unknown as (o: unknown) => unknown)(o) }));
jest.mock("./mic", () => ({ micPermission: async () => "granted" }));
jest.mock("./native", () => ({ canRecite: () => true }));
jest.mock("./model", () => ({ useModelState: () => ({ kind: "ready" }) }));

const tick = () => act(async () => {});

it("closes a microphone that opens after stop was asked for", async () => {
  const { result } = await renderHook(() => useRecite(null));
  await act(async () => {
    void result.current.start();
  });
  expect(result.current.phase).toBe("starting");
  await act(async () => {
    await result.current.stop();
  });
  expect(result.current.phase).toBe("idle");
  const mic = { stop: jest.fn(async () => undefined) };
  await act(async () => land?.(mic));
  await tick();
  expect(mic.stop).toHaveBeenCalledTimes(1);
  expect(result.current.phase).toBe("idle");
});

it("keeps a microphone that opens normally, and stops it on stop", async () => {
  const { result } = await renderHook(() => useRecite(null));
  await act(async () => {
    void result.current.start();
  });
  const mic = { stop: jest.fn(async () => undefined) };
  await act(async () => land?.(mic));
  await tick();
  expect(result.current.phase).toBe("listening");
  expect(mic.stop).not.toHaveBeenCalled();
  await act(async () => {
    await result.current.stop();
  });
  expect(mic.stop).toHaveBeenCalledTimes(1);
  expect(result.current.phase).toBe("idle");
});

it("ends the session cleanly and says so when listening stalls", async () => {
  let stall: (() => void) | undefined;
  mockListen.mockImplementationOnce(((o: { onStall: () => void }) => {
    stall = o.onStall;
    return new Promise((r) => (land = r));
  }) as never);
  const { result } = await renderHook(() => useRecite(null));
  await act(async () => {
    void result.current.start();
  });
  const mic = { stop: jest.fn(async () => undefined) };
  await act(async () => land?.(mic));
  await tick();
  expect(result.current.stalled).toBeNull();
  await act(async () => stall?.());
  await tick();
  expect(mic.stop).toHaveBeenCalledTimes(1);
  expect(result.current.phase).toBe("idle");
  expect(result.current.stalled).toBe("Listening stopped. Tap to carry on.");
  /* Starting again clears it. */
  await act(async () => {
    void result.current.start();
  });
  expect(result.current.stalled).toBeNull();
});
