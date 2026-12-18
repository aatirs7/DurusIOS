import { cleanup, render, screen } from "@testing-library/react-native";

import { glow, layout, scenery } from "./art/winter";
import { winter } from "./winter";

describe("the Winter palace look", () => {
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
        /* Its gradients carry the look's name, so they cannot meet another scene's. */
        for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="winter/);
        /* Every gradient it paints with is one it defines. */
        const made = new Set((xml.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1)));
        for (const use of xml.match(/url\(#([^)]+)\)/g) ?? []) expect(made.has(use.slice(5, -1))).toBe(true);
      }
      /* The palace keeps under the middle of the screen: its tallest point is below 60% of the height. */
      const { u, by } = layout(w, h);
      expect(by - 45 * u).toBeGreaterThanOrEqual(h * 0.6);
    }
  });

  it("renders the scenery, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<winter.Scenery w={393} h={852} still={still} />);
      expect(screen.getByTestId("winter-scenery")).toBeTruthy();
      expect(screen.getByTestId("winter-lamps")).toBeTruthy();
      await cleanup();
    }
  });

  it("drifts a dozen flakes", async () => {
    await render(<winter.Drift w={393} h={852} />);
    expect(screen.getAllByTestId("winter-palace-flake")).toHaveLength(12);
    await cleanup();
  });

  it("celebrates, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<winter.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("winter-scenery")).toBeTruthy();
      expect(screen.getAllByTestId("winter-settling")).toHaveLength(14);
      expect(screen.getAllByTestId("winter-glint")).toHaveLength(14);
      await cleanup();
    }
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<winter.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
    await cleanup();
  });
});
