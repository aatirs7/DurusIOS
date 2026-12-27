import { cleanup, render, screen } from "@testing-library/react-native";

import { bloom, bloomSpots, scenery } from "./art/rose";
import { rose } from "./rose";

const SIZES: [number, number][] = [
  [320, 568],
  [393, 852],
  [430, 932],
];

describe("the rose garden look", () => {
  it("draws its scenery as markup at every phone size", () => {
    for (const [w, h] of SIZES) {
      const xml = scenery(w, h);
      expect(xml.length).toBeGreaterThan(1000);
      expect(xml).not.toContain("NaN");
      expect(xml).not.toContain("undefined");
      expect(xml).not.toContain("<svg");
      /* Its gradients carry its own name, so they cannot meet another look's. */
      for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id.startsWith('id="rose-')).toBe(true);
      /* No pure white or pure black. */
      expect(xml.toLowerCase()).not.toMatch(/#ffffff|#000000/);
    }
    /* The same garden every time. */
    expect(scenery(393, 852)).toBe(scenery(393, 852));
  });

  it("keeps the markup small enough to parse on a phone for every mounted tab", () => {
    const xml = scenery(393, 852);
    expect(xml.length).toBeLessThan(100_000);
    expect((xml.match(/<[a-z]/g) ?? []).length).toBeLessThan(350);
    /* No shared pieces by reference: every shape is drawn where it stands. */
    expect(xml).not.toContain("<use");
  });

  it("opens its roses clear of the name in the middle", () => {
    for (const [w, h] of SIZES) {
      const spots = bloomSpots(w, h);
      expect(spots.length).toBeGreaterThanOrEqual(4);
      for (const s of spots) {
        expect(s.y + s.r < h * 0.4 || s.y - s.r > h * 0.6).toBe(true);
        const xml = bloom(s.r, s.tone, s.rot);
        expect(xml).not.toContain("NaN");
        expect(xml).not.toContain("undefined");
      }
    }
  });

  it("renders the scenery, with the sun breathing unless still", async () => {
    await render(<rose.Scenery w={393} h={852} still={false} />);
    expect(screen.getByTestId("rose-scenery")).toBeTruthy();
    expect(screen.getByTestId("rose-sun")).toBeTruthy();
    await cleanup();
    await render(<rose.Scenery w={393} h={852} still />);
    expect(screen.getByTestId("rose-scenery")).toBeTruthy();
    expect(screen.queryByTestId("rose-sun")).toBeNull();
    await cleanup();
  });

  it("drifts about a dozen petals", async () => {
    await render(<rose.Drift w={393} h={852} />);
    const petals = screen.getAllByTestId("rose-drift").length;
    expect(petals).toBeGreaterThanOrEqual(9);
    expect(petals).toBeLessThanOrEqual(14);
    await cleanup();
  });

  it("celebrates with petals and opening roses, and rests in bloom under Reduce Motion", async () => {
    await render(<rose.Celebrate w={393} h={852} still={false} />);
    expect(screen.getByTestId("rose-garden")).toBeTruthy();
    expect(screen.getAllByTestId("rose-bloom").length).toBe(6);
    expect(screen.getAllByTestId("rose-shower").length).toBeGreaterThan(10);
    await cleanup();
    await render(<rose.Celebrate w={393} h={852} still />);
    expect(screen.getByTestId("rose-garden")).toBeTruthy();
    expect(screen.getAllByTestId("rose-bloom").length).toBe(6);
    expect(screen.queryByTestId("rose-shower")).toBeNull();
    await cleanup();
  });

  it("has a glyph", async () => {
    await render(<rose.Icon color="red" size={24} />);
    expect(screen.toJSON()).toBeTruthy();
    await cleanup();
  });
});
