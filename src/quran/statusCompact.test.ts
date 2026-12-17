import { compactStatus, foldStatus, type StatusEvent } from "./status";
import { SURAHS, TOTAL_AYAHS } from "./tanzil";

const same = (a: StatusEvent[], b: StatusEvent[]) => {
  const x = foldStatus([...a]);
  const y = foldStatus([...b]);
  expect(Buffer.from(x.memorized).equals(Buffer.from(y.memorized))).toBe(true);
  expect(Buffer.from(x.understood).equals(Buffer.from(y.understood))).toBe(true);
};

describe("compactStatus", () => {
  it("drops events a later one fully covers, and folds to the same maps", () => {
    const ev: StatusEvent[] = [
      { type: "ayah_status_set", at: 1, index: 5, memorized: true },
      { type: "ayah_status_set", at: 2, index: 5, memorized: false },
      { type: "surah_status_set", at: 3, surah: 1, memorized: true },
      { type: "ayah_status_set", at: 4, index: 2, memorized: false },
      { type: "ayah_status_set", at: 5, index: 2, understood: true },
    ];
    const out = compactStatus(ev);
    expect(out).toEqual([ev[2], ev[3], ev[4]]);
    same(ev, out);
  });

  it("keeps an event while any ayah it sets is not set again", () => {
    const ev: StatusEvent[] = [
      { type: "surah_status_set", at: 1, surah: 112, memorized: true, understood: true },
      { type: "ayah_status_set", at: 2, index: SURAHS[111].start, memorized: false },
    ];
    expect(compactStatus(ev)).toBe(ev);
  });

  it("random logs fold the same before and after, and never grow", () => {
    let seed = 7;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % n);
    for (let run = 0; run < 30; run++) {
      const ev: StatusEvent[] = [];
      for (let k = 0; k < 400; k++) {
        const at = rnd(50);
        const f = rnd(3);
        const v = rnd(2) === 1;
        const fields = f === 0 ? { memorized: v } : f === 1 ? { understood: v } : { memorized: v, understood: !v };
        ev.push(rnd(5) === 0 ? { type: "surah_status_set", at, surah: 100 + rnd(15), ...fields } : { type: "ayah_status_set", at, index: SURAHS[99].start + rnd(TOTAL_AYAHS - SURAHS[99].start), ...fields });
      }
      const out = compactStatus(ev);
      expect(out.length).toBeLessThanOrEqual(ev.length);
      same(ev, out);
    }
  });
});
