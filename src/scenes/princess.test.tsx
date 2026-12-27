import { cleanup, render, screen } from "@testing-library/react-native";

import { crown, scenery, windows } from "./art/princess";
import { princess } from "./princess";

describe("the Princess look", () => {
  afterEach(async () => {
    await cleanup();
  });

  it("draws its scenery for small and large phones", () => {
    for (const [w, h] of [
      [320, 568],
      [393, 852],
      [430, 932],
    ] as const) {
      const xml = scenery(w, h);
      expect(xml.length).toBeGreaterThan(2000);
      expect(xml).toContain("<path");
      expect(xml).not.toContain("NaN");
      expect(xml).not.toContain("undefined");
      /* Its gradients carry the look's name, so they cannot clash with another scene's. */
      for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="princess/);
      /* The castle's windows stand in the lower part of the window, above the tab bar. */
      for (const p of windows(w, h)) {
        expect(p.y).toBeGreaterThan(h * 0.55);
        expect(p.y).toBeLessThan(h - 84);
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(w);
      }
    }
    expect(crown(64)).not.toMatch(/NaN|undefined/);
  });

  it("renders the scenery, moving and still", async () => {
    await render(<princess.Scenery w={393} h={852} still={false} />);
    expect(screen.getByTestId("princess-scenery")).toBeTruthy();
    /* The markup was parsed into drawing nodes, not passed over. */
    expect(JSON.stringify(screen.toJSON()).length).toBeGreaterThan(5000);
    await cleanup();
    await render(<princess.Scenery w={393} h={852} still />);
    expect(screen.getByTestId("princess-scenery")).toBeTruthy();
  });

  it("drifts a dozen small things", async () => {
    await render(<princess.Drift w={393} h={852} />);
    const n = screen.getAllByTestId("princess-spark").length + screen.getAllByTestId("princess-petal").length;
    expect(n).toBeGreaterThanOrEqual(9);
    expect(n).toBeLessThanOrEqual(14);
  });

  it("celebrates with sparkles, petals and a crown, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<princess.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("princess-crown")).toBeTruthy();
      expect(screen.getAllByTestId("princess-riser").length).toBe(12);
      expect(screen.getAllByTestId("princess-faller").length).toBe(7);
      await cleanup();
    }
  });

  it("has a glyph", async () => {
    await render(<princess.Icon color="red" size={18} />);
    expect(screen.toJSON()).toBeTruthy();
  });
});
