import { cleanup, render, screen } from "@testing-library/react-native";

import { layout, light, scenery } from "./art/jasmine";
import { jasmine } from "./jasmine";

describe("the Damascus jasmine look", () => {
  it("draws its scenery for small and large phones", () => {
    for (const [w, h] of [
      [320, 568],
      [393, 852],
      [430, 932],
    ]) {
      for (const xml of [scenery(w, h), light(w, h)]) {
        expect(xml.length).toBeGreaterThan(500);
        expect(xml).not.toContain("NaN");
        expect(xml).not.toContain("undefined");
        expect(xml).not.toContain("<svg");
        /* Its gradients and clips carry the look's name, so they cannot meet another scene's. */
        for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="jasmine/);
        /* Every gradient or clip it paints with is one it defines. */
        const made = new Set((xml.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1)));
        for (const use of xml.match(/url\(#([^)]+)\)/g) ?? []) expect(made.has(use.slice(5, -1))).toBe(true);
      }
      /* The wall keeps under the middle of the screen, and the arch and the basin sit in their places on it. */
      const L = layout(w, h);
      expect(L.top).toBeGreaterThanOrEqual(h * 0.6);
      expect(L.apex - L.t).toBeGreaterThan(L.top + L.corn);
      expect(L.by - L.R * 0.3).toBeGreaterThan(L.fy);
    }
  });

  it("renders the scenery, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<jasmine.Scenery w={393} h={852} still={still} />);
      expect(screen.getByTestId("jasmine-scenery")).toBeTruthy();
      expect(screen.getByTestId("jasmine-light")).toBeTruthy();
      expect(screen.getAllByTestId("jasmine-glint")).toHaveLength(6);
      expect(screen.queryAllByTestId("jasmine-ring")).toHaveLength(still ? 0 : 3);
      await cleanup();
    }
  });

  it("drifts a dozen flowers", async () => {
    await render(<jasmine.Drift w={393} h={852} />);
    expect(screen.getAllByTestId("jasmine-fall")).toHaveLength(12);
    await cleanup();
  });

  it("celebrates, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<jasmine.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("jasmine-scenery")).toBeTruthy();
      expect(screen.getAllByTestId("jasmine-settling")).toHaveLength(16);
      expect(screen.getAllByTestId("jasmine-glint")).toHaveLength(6);
      await cleanup();
    }
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<jasmine.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
    await cleanup();
  });
});
