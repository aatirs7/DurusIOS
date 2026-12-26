import { cleanup, render, screen } from "@testing-library/react-native";
import { parse } from "react-native-svg";

import { glints, glow, lamps, layout, scenery } from "./art/mughal";
import { mughal } from "./mughal";

describe("the Mughal garden look", () => {
  it("draws its scenery for small and large phones", () => {
    for (const [w, h] of [
      [320, 568],
      [393, 852],
      [430, 932],
    ]) {
      for (const xml of [scenery(w, h), glow(w, h)]) {
        expect(xml.length).toBeGreaterThan(500);
        expect(xml).not.toContain("NaN");
        expect(xml).not.toContain("undefined");
        expect(xml).not.toContain("<svg");
        /* Its gradients and clips carry the look's name, so they cannot meet another scene's. */
        for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="mughal/);
        /* Every gradient or clip it uses is one it defines. */
        const made = new Set((xml.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1)));
        for (const use of xml.match(/url\(#([^)]+)\)/g) ?? []) expect(made.has(use.slice(5, -1))).toBe(true);
      }
      /* The mausoleum keeps under the middle of the screen: its finial is below 60% of the height. */
      const { top } = layout(w, h);
      expect(top).toBeGreaterThanOrEqual(h * 0.6);
      /* The lamps and the glints sit low, on and beside the water. */
      for (const p of [...lamps(w, h), ...glints(w, h)]) {
        expect(p.y).toBeGreaterThan(h * 0.6);
        expect(p.y).toBeLessThan(h * 0.95);
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(w);
      }
    }
  });

  it("is markup the app's own SVG reader accepts, light enough to read in quickly", () => {
    for (const [w, h] of [
      [320, 568],
      [375, 667],
      [393, 852],
      [430, 932],
    ]) {
      for (const inner of [scenery(w, h), glow(w, h)]) {
        expect(inner.length).toBeLessThan(110_000);
        expect(inner).not.toMatch(/NaN|undefined|Infinity|#ffffff|#000000/i);
        const ast = parse(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`);
        expect(ast?.children.length).toBeGreaterThan(0);
      }
    }
  });

  it("renders the scenery, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<mughal.Scenery w={393} h={852} still={still} />);
      expect(screen.getByTestId("mughal-scenery")).toBeTruthy();
      expect(screen.getByTestId("mughal-blush")).toBeTruthy();
      expect(screen.getAllByTestId("mughal-glint")).toHaveLength(6);
      await cleanup();
    }
  });

  it("drifts a dozen marigold petals", async () => {
    await render(<mughal.Drift w={393} h={852} />);
    expect(screen.getAllByTestId("mughal-petal")).toHaveLength(12);
    await cleanup();
  });

  it("celebrates, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<mughal.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("mughal-scenery")).toBeTruthy();
      expect(screen.getAllByTestId("mughal-diya")).toHaveLength(14);
      expect(screen.getAllByTestId("mughal-settling")).toHaveLength(12);
      await cleanup();
    }
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<mughal.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
    await cleanup();
  });
});
