import { cleanup, render, screen } from "@testing-library/react-native";

import { brightStars, CRESCENT, glow, layout, meteors, moonPath, moonPhase, scenery, tentAt, twinkles } from "./art/desert";
import { desert } from "./desert";

const SIZES = [
  [320, 568],
  [375, 667],
  [393, 852],
  [430, 932],
] as const;

describe("the Desert night look", () => {
  it("draws its scenery for small and large phones, at every phase of the moon", () => {
    for (const [w, h] of SIZES) {
      for (const xml of [scenery(w, h), scenery(w, h, 0.5), scenery(w, h, 0.8), glow(w, h), brightStars(w, h)]) {
        expect(xml.length).toBeGreaterThan(500);
        expect(xml).not.toMatch(/NaN|undefined|Infinity/);
        expect(xml).not.toContain("<svg");
        /* Its gradients carry the look's name, so they cannot meet another scene's. */
        for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="desert/);
        /* Every gradient it paints with is one it defines. */
        const made = new Set((xml.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1)));
        for (const use of xml.match(/url\(#([^)]+)\)/g) ?? []) expect(made.has(use.slice(5, -1))).toBe(true);
      }
    }
  });

  it("keeps the dunes and the tent under the middle, and the sky's lights above the words", () => {
    for (const [w, h] of SIZES) {
      const L = layout(w, h);
      expect(L.top).toBeGreaterThanOrEqual(h * 0.6);
      expect(L.foot).toBe(h - 84);
      const t = tentAt(w, h);
      expect(t.y - t.s * 0.35).toBeGreaterThan(h * 0.6);
      for (const s of twinkles(w, h)) expect(s.y).toBeLessThan(h * 0.4);
      for (const m of meteors(w, h)) expect(m.y + Math.sin(m.a) * m.run).toBeLessThan(h * 0.4);
    }
  });

  it("finds the moon's phase from the date", () => {
    /* The full moon of 24 Dec 2026, and the new moon of 8 Jan 2027. */
    expect(moonPhase(new Date(Date.UTC(2026, 11, 24, 2)))).toBeCloseTo(0.5, 1);
    const fresh = moonPhase(new Date(Date.UTC(2027, 0, 7, 20)));
    expect(Math.min(fresh, 1 - fresh)).toBeLessThan(0.05);
    expect(CRESCENT).toBeLessThan(0.25);
    expect(moonPath(50, 50, 20, 0)).toContain("A");
  });

  it("renders the scenery, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<desert.Scenery w={393} h={852} still={still} />);
      expect(screen.getByTestId("desert-scenery")).toBeTruthy();
      expect(screen.getByTestId("desert-lamp")).toBeTruthy();
      expect(screen.queryAllByTestId("desert-twinkle")).toHaveLength(still ? 0 : 6);
      expect(screen.queryAllByTestId("desert-meteor")).toHaveLength(still ? 0 : 1);
      await cleanup();
    }
  });

  it("drifts ten glints of sand", async () => {
    await render(<desert.Drift w={393} h={852} />);
    expect(screen.getAllByTestId("desert-grain")).toHaveLength(10);
    await cleanup();
  });

  it("celebrates with a shower, and rests as a finished picture under Reduce Motion", async () => {
    await render(<desert.Celebrate w={393} h={852} still={false} />);
    expect(screen.getByTestId("desert-scenery")).toBeTruthy();
    expect(screen.getByTestId("desert-shine")).toBeTruthy();
    expect(screen.getAllByTestId("desert-meteor")).toHaveLength(7);
    await cleanup();
    await render(<desert.Celebrate w={393} h={852} still />);
    expect(screen.getByTestId("desert-shine")).toBeTruthy();
    expect(screen.queryAllByTestId("desert-meteor")).toHaveLength(0);
    await cleanup();
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<desert.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
    await cleanup();
  });
});
