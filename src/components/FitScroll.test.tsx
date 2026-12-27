import { needsScroll } from "./FitScroll";

describe("needsScroll", () => {
  it("stays still while the content fits its window", () => {
    expect(needsScroll(649, 533)).toBe(false);
    expect(needsScroll(572, 572)).toBe(false);
  });

  it("ignores a rounding point of difference", () => {
    expect(needsScroll(572, 572.6)).toBe(false);
    expect(needsScroll(572, 573)).toBe(false);
  });

  it("scrolls once the content is taller than the window", () => {
    /* Progress, Overview on a 667 high phone: 488 of content in a 426 page. */
    expect(needsScroll(426, 488)).toBe(true);
    expect(needsScroll(445, 494)).toBe(true);
  });

  it("stays still until the window has been measured", () => {
    expect(needsScroll(0, 300)).toBe(false);
  });
});
