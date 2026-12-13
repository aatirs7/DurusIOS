/* Show more on the server: the `not` list and the filter that keeps shown places out. */
import { cleanNot, overlaps, withoutShown } from "../../server/ask";

describe("ask show more", () => {
  test("overlaps compares ayah spans, whole surahs included", () => {
    expect(overlaps("2:255", "2:254-256")).toBe(true);
    expect(overlaps("94", "94:5")).toBe(true);
    expect(overlaps("94:5-6", "94:7")).toBe(false);
    expect(overlaps("2:255", "3:255")).toBe(false);
    expect(overlaps("3:121-175", "3:140")).toBe(true);
    expect(overlaps("nonsense", "2:255")).toBe(false);
  });

  test("cleanNot keeps real refs only, once each, at most 60", () => {
    expect(cleanNot("2:255, 94:5-6,,x,2:255,115:1,36")).toEqual(["2:255", "94:5-6", "36"]);
    const many = Array.from({ length: 80 }, (_, i) => `2:${i + 1}`);
    expect(cleanNot(many.join(","))).toHaveLength(60);
  });

  test("withoutShown drops any result sharing an ayah with a shown place", () => {
    const a = {
      line: "More places",
      results: [
        { ref: "2:255", reason: "a" },
        { ref: "94:4-6", reason: "b" },
        { ref: "13:28", reason: "c" },
        { ref: "12:86", reason: "d" },
      ],
    };
    expect(withoutShown(a, ["2:255", "94:5-6", "12"]).results.map((r) => r.ref)).toEqual(["13:28"]);
  });
});
