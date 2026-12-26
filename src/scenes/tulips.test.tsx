import { cleanup, render, screen } from "@testing-library/react-native";
import { parse } from "react-native-svg";

import { TALL, bed, halo, head, layout, petals, scenery } from "./art/tulips";
import { tulips } from "./tulips";

describe("the Ottoman tulips look", () => {
  it("draws its scenery for small and large phones", () => {
    for (const [w, h] of [
      [320, 568],
      [375, 667],
      [393, 852],
      [430, 932],
    ]) {
      const p = petals(40, "cream");
      for (const xml of [scenery(w, h), scenery(w, h, { front: false }), head(10, 10, 40, "red", 6, 1), halo(30), p.back + p.left + p.right + p.mid]) {
        expect(xml.length).toBeGreaterThan(100);
        expect(xml).not.toMatch(/NaN|undefined|Infinity|#ffffff|#000000/i);
        expect(xml).not.toContain("<svg");
        /* Its gradients and clips carry the look's name, so they cannot meet another scene's. */
        for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="tulips/);
        /* Every gradient or clip it paints with is one it defines in the same markup. */
        const made = new Set((xml.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1)));
        for (const use of xml.match(/url\(#([^)]+)\)/g) ?? []) expect(made.has(use.slice(5, -1))).toBe(true);
      }
      /* The city keeps under the middle of the screen: the great dome below 60%, the minaret tips below 57%. */
      const L = layout(w, h);
      expect(L.mosque.y - 34 * L.u).toBeGreaterThanOrEqual(h * 0.6 - 0.5);
      expect(L.mosque.y - TALL * L.u).toBeGreaterThanOrEqual(h * 0.57 - 0.5);
      /* Every tulip head stands clear above the tab bar. */
      for (const t of bed(w, h)) expect(t.y).toBeLessThanOrEqual(L.floor);
    }
  });

  it("is markup the app's SVG reader accepts, light enough to read in quickly", () => {
    for (const [w, h] of [
      [320, 568],
      [375, 667],
      [393, 852],
      [430, 932],
    ]) {
      for (const inner of [scenery(w, h), scenery(w, h, { front: false })]) {
        expect(inner.length).toBeGreaterThan(500);
        expect(inner.length).toBeLessThan(110_000);
        const ast = parse(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`);
        expect(ast?.children.length).toBeGreaterThan(0);
      }
    }
  });

  it("renders the scenery, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<tulips.Scenery w={393} h={852} still={still} />);
      expect(screen.getByTestId("tulips-scenery")).toBeTruthy();
      expect(screen.getAllByTestId("tulips-head")).toHaveLength(9);
      if (still) expect(screen.queryAllByTestId("tulips-glint")).toHaveLength(0);
      else expect(screen.getAllByTestId("tulips-glint")).toHaveLength(8);
      await cleanup();
    }
  });

  it("drifts a dozen petals", async () => {
    await render(<tulips.Drift w={393} h={852} />);
    expect(screen.getAllByTestId("tulips-petal")).toHaveLength(12);
    await cleanup();
  });

  it("celebrates, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<tulips.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("tulips-scenery")).toBeTruthy();
      expect(screen.getAllByTestId("tulips-head")).toHaveLength(9);
      expect(screen.getAllByTestId("tulips-halo")).toHaveLength(9);
      await cleanup();
    }
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<tulips.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
    await cleanup();
  });
});
