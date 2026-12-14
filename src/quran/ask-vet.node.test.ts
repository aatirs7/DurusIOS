/* The search checker's verdicts (server/ask.ts applyVerdicts): keep, trim inside the place, or drop. */
import { applyVerdicts } from "../../server/ask";
import { ayahText } from "../../server/ask-text";

const answer = {
  line: "Places for you",
  results: [
    { ref: "13:28", reason: "Hearts find rest." },
    { ref: "65:2-3", reason: "A way out for the mindful." },
    { ref: "65:2", reason: "A way out." },
    { ref: "94:5-6", reason: "Ease with hardship." },
  ],
};

describe("ask checker", () => {
  test("keeps, trims inside the place and drops, and marks the answer checked", () => {
    const out = applyVerdicts(answer, {
      results: [
        { n: 1, verdict: "keep", reason: "Speaks of hearts finding rest in remembering Allah." },
        { n: 2, verdict: "trim", ref: "65:3", reason: "Promises that Allah is enough for whoever relies on Him." },
        { n: 3, verdict: "drop" },
        { n: 4, verdict: "keep" },
      ],
    });
    expect(out.vetted).toBe(true);
    expect(out.results.map((r) => r.ref)).toEqual(["13:28", "65:3", "94:5-6"]);
    expect(out.results[0].reason).toMatch(/^Speaks of/);
    expect(out.results[2].reason).toBe("Ease with hardship.");
  });

  test("a trim may only narrow a place, never move it elsewhere", () => {
    const out = applyVerdicts(answer, { results: [{ n: 2, verdict: "trim", ref: "2:255" }] });
    expect(out.results.map((r) => r.ref)).toContain("65:2-3");
    expect(out.results.map((r) => r.ref)).not.toContain("2:255");
  });

  test("a ruling in a new reason is not used", () => {
    const out = applyVerdicts(answer, { results: [{ n: 1, verdict: "keep", reason: "You must pray more, it is haram not to." }] });
    expect(out.results[0].reason).toBe("Hearts find rest.");
  });

  test("garbage from the checker keeps every place", () => {
    expect(applyVerdicts(answer, "nonsense").results).toHaveLength(4);
  });

  test("reads the real ayah text", () => {
    expect(ayahText(1, 1)).toBe("بسم الله الرحمن الرحيم");
    expect(ayahText(114, 6).length).toBeGreaterThan(0);
  });
});
