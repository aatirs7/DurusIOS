import { cleanup, render, screen } from "@testing-library/react-native";

import { andalus } from "./andalus";
import { layout, passLift, passOpts, scenery } from "./art/andalus";

const SIZES = [
  [320, 568],
  [375, 667],
  [393, 852],
  [430, 932],
] as const;

describe("the Andalusian courtyard", () => {
  it("draws its scenery at every size, with no bad numbers", () => {
    for (const [w, h] of SIZES) {
      for (const o of [undefined, passOpts(w, h)]) {
        const xml = scenery(w, h, o);
        expect(xml.length).toBeGreaterThan(2000);
        expect(xml).toContain("<path");
        expect(xml).not.toContain("NaN");
        expect(xml).not.toContain("undefined");
        expect(xml).not.toContain("Infinity");
        /* Its ids are its own. */
        for (const m of xml.matchAll(/id="([^"]+)"/g)) expect(m[1].startsWith("andalus")).toBe(true);
      }
    }
  });

  it("keeps to the lower part of the screen, with a star under the fountain", () => {
    for (const [w, h] of SIZES) {
      const L = layout(w, h);
      expect(L.roofTop).toBeGreaterThan(h * 0.55);
      expect(L.bandBot).toBeLessThanOrEqual(h - 84);
      expect(L.n % 2).toBe(1);
      expect(L.stars[(L.n - 1) / 2].x).toBeCloseTo(L.cx, 3);
      expect(L.stars).toHaveLength(L.n);
    }
  });

  it("leaves the middle of the pass moment clear for the name", () => {
    for (const [w, h] of SIZES) {
      const o = passOpts(w, h);
      const L = layout(w, h, o);
      expect((o.bays ?? 5) % 2).toBe(1);
      expect(L.roofTop).toBeGreaterThanOrEqual(h * 0.6);
      /* The tallest arc of the fountain. */
      expect(L.jetY - 74 * passLift(w, h) * L.s).toBeGreaterThanOrEqual(h * 0.6);
      expect(L.stars[(L.n - 1) / 2].x).toBeCloseTo(L.cx, 3);
    }
  });

  it("renders the scenery, moving and still", async () => {
    await render(<andalus.Scenery w={393} h={852} still={false} />);
    expect(screen.getByTestId("andalus-scenery")).toBeTruthy();
    await cleanup();
    await render(<andalus.Scenery w={393} h={852} still />);
    expect(screen.getByTestId("andalus-scenery")).toBeTruthy();
    await cleanup();
  });

  it("drifts about a dozen petals", async () => {
    await render(<andalus.Drift w={393} h={852} />);
    const n = screen.getAllByTestId("andalus-petal").length;
    expect(n).toBeGreaterThanOrEqual(9);
    expect(n).toBeLessThanOrEqual(14);
    await cleanup();
  });

  it("celebrates, and rests in the finished picture under Reduce Motion", async () => {
    await render(<andalus.Celebrate w={393} h={852} still={false} />);
    expect(screen.getByTestId("andalus-celebrate")).toBeTruthy();
    const lit = screen.getAllByTestId("andalus-lit").length;
    expect(lit).toBe(layout(393, 852, passOpts(393, 852)).n);
    await cleanup();
    await render(<andalus.Celebrate w={393} h={852} still />);
    expect(screen.getAllByTestId("andalus-lit")).toHaveLength(lit);
    expect(screen.getByTestId("andalus-arcs")).toBeTruthy();
    await cleanup();
  });

  it("has a glyph", async () => {
    await render(<andalus.Icon color="currentColor" size={18} />);
    expect(screen.toJSON()).toBeTruthy();
    await cleanup();
  });
});
