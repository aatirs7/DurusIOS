import { BEHIND, SILENT_MS, TIMED_OUT, stallNow, within } from "./watchdog";

/* What ends a recitation that can no longer go on, and waits that give up. */

it("calls silence only on the second look in a row", () => {
  const first = stallNow({ sinceAudioMs: SILENT_MS + 1, pending: 0, suspect: false });
  expect(first).toEqual({ stall: null, suspect: true });
  expect(stallNow({ sinceAudioMs: SILENT_MS + 1001, pending: 0, suspect: first.suspect })).toEqual({ stall: "silent", suspect: true });
});

it("forgets a quiet moment once sound arrives again", () => {
  expect(stallNow({ sinceAudioMs: 120, pending: 2, suspect: true })).toEqual({ stall: null, suspect: false });
});

it("calls the engine behind once too many buffers are waiting", () => {
  expect(stallNow({ sinceAudioMs: 50, pending: BEHIND, suspect: false }).stall).toBeNull();
  expect(stallNow({ sinceAudioMs: 50, pending: BEHIND + 1, suspect: false }).stall).toBe("behind");
});

describe("within", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("gives the answer when it comes in time", async () => {
    await expect(within(Promise.resolve(7), 1000)).resolves.toBe(7);
  });

  it("gives up on a wait that never ends", async () => {
    const p = within(new Promise(() => undefined), 3000);
    jest.advanceTimersByTime(3000);
    await expect(p).resolves.toBe(TIMED_OUT);
  });

  it("never throws", async () => {
    await expect(within(Promise.reject(new Error("no")), 1000)).resolves.toBe(TIMED_OUT);
  });
});
