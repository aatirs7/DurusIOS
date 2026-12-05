import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";

import { buildQuestion, buildSession, locate, quizPool, rng, type QuizSource } from "./ayahQuiz";

const TOTAL = 6236;

function marks(ranges: [number, number, number][]): Uint8Array {
  const m = new Uint8Array(TOTAL);
  for (const [surah, from, to] of ranges) for (let a = from; a <= to; a++) m[SURAHS[surah - 1].start + a - 1] = 1;
  return m;
}

/* Fake translations: every ayah in the given surahs. */
function source(surahs: number[]): QuizSource {
  return {
    text: ayahForDisplay,
    english: (g) => (surahs.includes(locate(g).surah) ? `meaning of ${locate(g).surah}:${locate(g).number}` : null),
  };
}

describe("ayah quiz", () => {
  it("locates global indexes", () => {
    expect(locate(0)).toEqual({ surah: 1, number: 1 });
    expect(locate(7)).toEqual({ surah: 2, number: 1 });
    expect(locate(6235)).toEqual({ surah: 114, number: 6 });
  });

  it("asks only about ayahs both memorized and understood", () => {
    const pool = quizPool(marks([[112, 1, 4], [113, 1, 5]]), marks([[112, 1, 4], [113, 1, 2]]));
    expect(pool.map(locate).map((x) => `${x.surah}:${x.number}`)).toEqual(["112:1", "112:2", "112:3", "112:4", "113:1", "113:2"]);
    expect(quizPool(marks([[112, 1, 4], [113, 1, 5]]), marks([[112, 1, 4], [113, 1, 2]]), 113)).toHaveLength(2);
  });

  it("builds every kind with one right answer and distinct options", () => {
    const m = marks([[67, 1, 30]]);
    const pool = quizPool(m, m);
    const src = source([67]);
    for (const kind of ["meaning", "which", "next", "missing"] as const) {
      const q = buildQuestion(kind, SURAHS[66].start + 4, pool, src, rng(7));
      expect(q).not.toBeNull();
      const ids = q!.options.map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.filter((i) => i === q!.answer)).toHaveLength(1);
      expect(ids.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("the next ayah's answer is the following ayah, and the last ayah has no next", () => {
    const m = marks([[112, 1, 4]]);
    const pool = quizPool(m, m);
    const q = buildQuestion("next", SURAHS[111].start, pool, source([]), rng(1));
    expect(q!.answer).toBe(String(SURAHS[111].start + 1));
    expect(buildQuestion("next", SURAHS[111].start + 3, pool, source([]), rng(1))).toBeNull();
  });

  it("never asks what follows a repeated ayah", () => {
    const m = marks([[55, 1, 78]]);
    /* 55:13 is the first "Which of the favours of your Lord" refrain. */
    expect(buildQuestion("next", SURAHS[54].start + 12, quizPool(m, m), source([]), rng(1))).toBeNull();
  });

  it("a missing word question blanks one word that is among the options", () => {
    const m = marks([[67, 1, 30]]);
    const q = buildQuestion("missing", SURAHS[66].start, quizPool(m, m), source([]), rng(3))!;
    expect(q.arabic).toContain("_____");
    expect(ayahForDisplay(SURAHS[66].start).split(" ")).toContain(q.answer);
  });

  it("without translations, asks only memorization questions", () => {
    const m = marks([[67, 1, 30]]);
    const qs = buildSession(quizPool(m, m), source([]), {}, { seed: 5 });
    expect(qs).toHaveLength(10);
    expect(new Set(qs.map((q) => q.kind))).toEqual(new Set(["next", "missing"]));
  });

  it("with translations, mixes all four kinds and leads with meaning", () => {
    const m = marks([[67, 1, 30]]);
    const qs = buildSession(quizPool(m, m), source([67]), {}, { seed: 5 });
    expect(qs[0].kind).toBe("meaning");
    expect(new Set(qs.map((q) => q.kind)).size).toBe(4);
  });

  it("asks missed ayahs first", () => {
    const m = marks([[67, 1, 30]]);
    const pool = quizPool(m, m);
    const missed = SURAHS[66].start + 20;
    const now = 10 * 86_400_000;
    const history = Object.fromEntries(pool.map((g) => [g, { right: 3, wrong: 0, last: now }]));
    history[missed] = { right: 0, wrong: 2, last: now };
    expect(buildSession(pool, source([67]), history, { seed: 9, now })[0].ayah).toBe(missed);
  });

  it("a tiny pool still makes a session, asking each ayah different ways", () => {
    const m = marks([[112, 1, 4]]);
    const qs = buildSession(quizPool(m, m), source([112]), {}, { seed: 2 });
    expect(qs.length).toBeGreaterThan(4);
    const pairs = qs.map((q) => `${q.ayah}-${q.kind}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });
});
