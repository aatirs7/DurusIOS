import { useQuranStatus } from "./quranStatus";

describe("memorization test data", () => {
  it("never clears marks on an update, from the App Store build's version 1 or any other", async () => {
    const opts = useQuranStatus.persist.getOptions();
    expect(opts.version).toBe(7);
    const old = { events: [{ type: "surah_status_set", at: 1, surah: 112, memorized: true, understood: true }], passed: [6221], toConfirm: [2] };
    for (const from of [0, 1, 2, 3, 4, 5, 6]) {
      expect(await opts.migrate!(old, from)).toEqual(old);
    }
  });

  it("only ever adds to passed", () => {
    useQuranStatus.setState({ passed: [] });
    useQuranStatus.getState().markPassed([5, 3, 5]);
    useQuranStatus.getState().markPassed([4]);
    expect(useQuranStatus.getState().passed).toEqual([3, 4, 5]);
  });
});
