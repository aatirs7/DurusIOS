import { useQuranStatus } from "./quranStatus";

describe("memorization test data", () => {
  it("clears marks made before the test, once (version 3)", async () => {
    const opts = useQuranStatus.persist.getOptions();
    const old = { events: [{ type: "surah_status_set", at: 1, surah: 112, memorized: true, understood: true }], passed: [6221] };
    expect(await opts.migrate!(old, 2)).toMatchObject({ events: [], passed: [], toConfirm: [] });
    const now = { events: [{ type: "surah_status_set", at: 2, surah: 1, memorized: true }], passed: [0], toConfirm: [] };
    expect(await opts.migrate!(now, 5)).toEqual(now);
  });

  it("adds the screenshot fill once (version 4), keeping what was there", async () => {
    const opts = useQuranStatus.persist.getOptions();
    const mine = { events: [{ type: "surah_status_set", at: 2, surah: 1, memorized: true }], passed: [0], toConfirm: [] };
    const out = (await opts.migrate!(mine, 3)) as { events: { at: number }[]; passed: number[] };
    expect(out.events.length).toBeGreaterThan(100);
    expect(out.events).toContainEqual(mine.events[0]);
    expect(out.passed).toContain(0);
    expect(out.passed.length).toBeGreaterThan(3000);
  });

  it("adds only round two on a phone that already has round one (version 5)", async () => {
    const opts = useQuranStatus.persist.getOptions();
    const out = (await opts.migrate!({ events: [], passed: [], toConfirm: [] }, 4)) as { passed: number[] };
    expect(out.passed.length).toBeGreaterThan(1500);
    expect(out.passed.length).toBeLessThan(1800);
  });

  it("only ever adds to passed", () => {
    useQuranStatus.setState({ passed: [] });
    useQuranStatus.getState().markPassed([5, 3, 5]);
    useQuranStatus.getState().markPassed([4]);
    expect(useQuranStatus.getState().passed).toEqual([3, 4, 5]);
  });
});
