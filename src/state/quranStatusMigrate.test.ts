import { useQuranStatus } from "./quranStatus";

describe("memorization test data", () => {
  it("clears every mark once (versions 3 and 6), screenshot fill included", async () => {
    const opts = useQuranStatus.persist.getOptions();
    const old = { events: [{ type: "surah_status_set", at: 1, surah: 112, memorized: true, understood: true }], passed: [6221], toConfirm: [2] };
    for (const from of [2, 3, 4, 5]) {
      expect(await opts.migrate!(old, from)).toMatchObject({ events: [], passed: [], toConfirm: [] });
    }
    const now = { events: [{ type: "surah_status_set", at: 2, surah: 1, memorized: true }], passed: [0], toConfirm: [] };
    expect(await opts.migrate!(now, 6)).toEqual(now);
  });

  it("only ever adds to passed", () => {
    useQuranStatus.setState({ passed: [] });
    useQuranStatus.getState().markPassed([5, 3, 5]);
    useQuranStatus.getState().markPassed([4]);
    expect(useQuranStatus.getState().passed).toEqual([3, 4, 5]);
  });
});
