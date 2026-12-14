import { complete, phrases } from "./phrases";

describe("type-ahead phrases", () => {
  it("only finishes I feel with feeling words", () => {
    const all = phrases().map((p) => p.toLowerCase());
    expect(all).toContain("i feel anxious");
    expect(all).not.toContain("i feel cancer");
    expect(all).not.toContain("i feel choice");
    expect(all).not.toContain("help with anxious");
  });
  it("suggests nothing after a lone letter", () => {
    expect(complete("i c")).toEqual([]);
  });
  it("still completes a real start", () => {
    expect(complete("i feel anx", 3)[0]?.toLowerCase()).toBe("i feel anxious");
  });
});
