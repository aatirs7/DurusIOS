import { cleanup, render, screen } from "@testing-library/react-native";

import { abra, back, front, glints, layout, lights, quarter, scenery, towers, windows } from "./art/dubai";
import { dubai } from "./dubai";

const SIZES = [
  [320, 568],
  [375, 667],
  [393, 852],
  [430, 932],
] as const;

describe("the Dubai creek look", () => {
  it("draws its scenery for small and large phones", () => {
    for (const [w, h] of SIZES) {
      const parts = [scenery(w, h), back(w, h), front(w, h), abra(layout(w, h).s), ...[0, 1, 2, 3, 4].map((g) => lights(w, h, g))];
      for (const xml of parts) {
        expect(xml.length).toBeGreaterThan(500);
        expect(xml).not.toMatch(/NaN|undefined|Infinity|#ffffff|#000000/i);
        expect(xml).not.toContain("<svg");
        /* Its gradients carry the look's name, so they cannot meet another scene's. */
        for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="dubai/);
      }
      /* Every gradient it paints with is one it defines. */
      const all = scenery(w, h);
      const made = new Set((all.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1)));
      for (const use of all.match(/url\(#([^)]+)\)/g) ?? []) expect(made.has(use.slice(5, -1))).toBe(true);
      /* The two layers are the whole drawing. */
      expect(all).toBe(back(w, h) + front(w, h));
    }
  });

  it("keeps the middle of the screen calm", () => {
    for (const [w, h] of SIZES) {
      const L = layout(w, h);
      /* Only the slender needle reaches past 60% of the height, and not above half. */
      expect(L.needleTop).toBeGreaterThanOrEqual(h * 0.48);
      for (const t of towers(w, h)) expect(t.top).toBeGreaterThanOrEqual(h * 0.57);
      for (const p of windows(w, h)) expect(p.y).toBeGreaterThanOrEqual(h * 0.5);
      /* The old quarter stands lower still. */
      const q = quarter(w, h);
      expect(q.minTop).toBeGreaterThanOrEqual(h * 0.62);
      expect(q.roofL - 17 * L.s).toBeGreaterThanOrEqual(h * 0.62);
      /* The water's glints lie on the creek, between the far bank and the quay. */
      for (const g of glints(w, h)) {
        expect(g.y).toBeGreaterThan(L.horizon);
        expect(g.y).toBeLessThan(L.quay);
      }
      /* Each group of windows has some lights. */
      for (const g of [0, 1, 2, 3, 4]) expect(windows(w, h).filter((p) => p.g === g).length).toBeGreaterThan(5);
    }
  });

  it("renders the scenery, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<dubai.Scenery w={393} h={852} still={still} />);
      expect(screen.getByTestId("dubai-scenery")).toBeTruthy();
      expect(screen.getByTestId("dubai-front")).toBeTruthy();
      expect(screen.getByTestId("dubai-abra")).toBeTruthy();
      expect(screen.getAllByTestId("dubai-lights")).toHaveLength(5);
      expect(screen.getAllByTestId("dubai-glint")).toHaveLength(7);
      await cleanup();
    }
  });

  it("drifts about a dozen motes", async () => {
    await render(<dubai.Drift w={393} h={852} />);
    expect(screen.getAllByTestId("dubai-mote")).toHaveLength(11);
    await cleanup();
  });

  it("celebrates, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<dubai.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("dubai-scenery")).toBeTruthy();
      expect(screen.getAllByTestId("dubai-lights")).toHaveLength(5);
      expect(screen.getAllByTestId("dubai-burst")).toHaveLength(6);
      expect(screen.getAllByTestId("dubai-spark")).toHaveLength(8);
      await cleanup();
    }
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<dubai.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
    await cleanup();
  });
});
