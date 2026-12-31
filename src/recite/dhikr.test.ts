import { ADHKAR } from "@/barakah/adhkar";

import { ENDING, listenFor, LOOSE, PHRASES, sounds, TOKENS, VOCAB, WARM } from "./dhikr";
import { dhikrLine } from "./dhikrLine";

/* What the model would give for these sounds, each held a few frames, with `far` on every other sound. */
function heard(line: string, hold = 3, far = -9): Float32Array[] {
  const rows: Float32Array[] = [];
  const row = (id: number) => {
    const r = new Float32Array(VOCAB).fill(far);
    r[id] = -0.01;
    return r;
  };
  for (const ch of line) for (let k = 0; k < hold; k++) rows.push(row(ch === " " ? 0 : TOKENS.indexOf(ch) + 1));
  return rows;
}
const count = (rows: Float32Array[], lines = PHRASES as { id: string; sounds: string[] }[], ending = false) => {
  const l = ending ? listenFor(lines, ENDING) : listenFor(lines, LOOSE, WARM);
  const n: Record<string, number> = {};
  for (const r of rows) for (const id of l.push(r)) n[id] = (n[id] ?? 0) + 1;
  return n;
};

describe("counting dhikr", () => {
  it.each(PHRASES.map((p) => [p.name, p] as const))("counts forty of %s as forty, and nothing else", (_n, p) => {
    for (const s of p.sounds) expect(count(heard(`${s} `.repeat(40)))).toEqual({ [p.id]: 40 });
  });

  it("counts each phrase in a mix as itself", () => {
    const of = (id: string) => PHRASES.find((p) => p.id === id)!.sounds[0];
    expect(count(heard(`${of("subhan")} `.repeat(33) + `${of("hamd")} `.repeat(33) + `${of("takbir")} `.repeat(34)))).toEqual({ subhan: 33, hamd: 33, takbir: 34 });
  });

  it("counts nothing in silence or in other words", () => {
    expect(count(heard(" ".repeat(500)))).toEqual({});
    expect(count(heard("مaلiكiيaوميدIن قuلهuوaرaبيi نaاسi "))).toEqual({});
  });

  /* One sound wrong: too far by itself, near enough while repeating. */
  const right = "سuبحAنaلAه ";
  const rough = heard("سuبجAنaلAه ", 2, -4);

  it("gives room only to the phrase being repeated, and only for a while", () => {
    expect(count(rough)).toEqual({});
    expect(count([...heard(right.repeat(3)), ...rough])).toEqual({ subhan: 4 });
    expect(count([...heard(right.repeat(3) + " ".repeat(120)), ...rough])).toEqual({ subhan: 3 });
    expect(count([...heard(right.repeat(3) + "aلحaمدuلiلAه "), ...rough])).toEqual({ subhan: 3, hamd: 1 });
  });

  it("does not take a rough one that comes too soon for the pace", () => {
    const slow = heard(`${" ".repeat(30)}${right}`.repeat(4));
    expect(count([...slow, ...rough])).toEqual({ subhan: 4 });
    expect(count([...slow, ...heard(" ".repeat(30)), ...rough])).toEqual({ subhan: 5 });
  });
});

describe("the adhkar's closing words", () => {
  it.each(ADHKAR.map((d) => [d.id, d] as const))("%s: heard once each time it is said", (_id, d) => {
    for (const time of ["morning", "evening"] as const) {
      const line = dhikrLine(d, time);
      expect(line.length).toBeGreaterThan(7);
      const lines = [{ id: d.id, sounds: [line] }];
      expect(count(heard(`${line} `.repeat(3)), lines, true)).toEqual({ [d.id]: 3 });
      const text = d.arabic ? (typeof d.arabic === "string" ? d.arabic : d.arabic[time]) : null;
      if (text) expect(count(heard(`${sounds(text)} `), lines, true)).toEqual({ [d.id]: 1 });
    }
  });
});
