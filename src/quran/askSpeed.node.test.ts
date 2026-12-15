import { modelScore, seedCalls, withTrace, type AskTrace } from "../../server/ask";

describe("picking the fastest model lately", () => {
  it("ranks a model that keeps failing behind one that answers", () => {
    const now = Date.now();
    seedCalls([
      ...[1, 2, 3].map((k) => ({ model: "gemini-flash-lite-latest", role: "first" as const, ms: 900, ok: false, at: now - k * 1000 })),
      ...[1, 2, 3].map((k) => ({ model: "openai/gpt-oss-120b", role: "first" as const, ms: 1400, ok: true, at: now - k * 1000 })),
    ]);
    expect(modelScore("openai/gpt-oss-120b", "first", now)).toBeLessThan(modelScore("gemini-flash-lite-latest", "first", now));
  });

  it("forgets calls older than an hour", () => {
    const now = Date.now();
    seedCalls([1, 2, 3].map((k) => ({ model: "gemini-flash-latest", role: "first" as const, ms: 9000, ok: true, at: now - 2 * 3600_000 - k })));
    expect(modelScore("gemini-flash-latest", "first", now)).toBe(2500);
  });

  it("carries a trace through a request", async () => {
    const t: AskTrace = { path: "", calls: [] };
    await withTrace(t, async () => undefined);
    expect(t).toEqual({ path: "", calls: [] });
  });
});
