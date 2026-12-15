import { useQuranStatus } from "./quranStatus";

describe("memorization test data", () => {
  it("clears marks made before the test, once (version 3)", async () => {
    const opts = useQuranStatus.persist.getOptions();
    const old = { events: [{ type: "surah_status_set", at: 1, surah: 112, memorized: true, understood: true }], passed: [6221] };
    expect(await opts.migrate!(old, 2)).toMatchObject({ events: [], passed: [], toConfirm: [] });
    const now = { events: [{ type: "surah_status_set", at: 2, surah: 1, memorized: true }], passed: [0], toConfirm: [] };
    expect(await opts.migrate!(now, 3)).toEqual(now);
  });

  it("only ever adds to passed", () => {
    useQuranStatus.setState({ passed: [] });
    useQuranStatus.getState().markPassed([5, 3, 5]);
    useQuranStatus.getState().markPassed([4]);
    expect(useQuranStatus.getState().passed).toEqual([3, 4, 5]);
  });
});
