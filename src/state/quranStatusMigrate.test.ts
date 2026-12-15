import { SURAHS } from "@/quran/tanzil";

import { useQuranStatus } from "./quranStatus";

describe("memorization test data", () => {
  it("counts marks made before the test as passed (version 2)", async () => {
    const opts = useQuranStatus.persist.getOptions();
    const old = { events: [{ type: "surah_status_set", at: 1, surah: 112, memorized: true }] };
    const out = (await opts.migrate!(old, 1)) as { passed: number[]; toConfirm: number[] };
    const s = SURAHS[111];
    expect(out.passed).toEqual([s.start, s.start + 1, s.start + 2, s.start + 3]);
    expect(out.toConfirm).toEqual([]);
  });

  it("only ever adds to passed", () => {
    useQuranStatus.setState({ passed: [] });
    useQuranStatus.getState().markPassed([5, 3, 5]);
    useQuranStatus.getState().markPassed([4]);
    expect(useQuranStatus.getState().passed).toEqual([3, 4, 5]);
  });
});
