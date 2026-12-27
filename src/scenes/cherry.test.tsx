import { cleanup, render, screen } from "@testing-library/react-native";

import { opened, petalPath, scenery } from "./art/cherry";
import { cherry } from "./cherry";

const SIZES: [number, number][] = [
  [320, 568],
  [393, 852],
  [430, 932],
];

describe("the cherry blossom look", () => {
  it("draws its scenery as markup at every phone size", () => {
    for (const [w, h] of SIZES) {
      for (const xml of [scenery(w, h), opened(w, h)]) {
        expect(xml.length).toBeGreaterThan(1000);
        expect(xml).not.toContain("NaN");
        expect(xml).not.toContain("undefined");
        expect(xml).not.toContain("<svg");
        /* Its gradients carry its own name, so they cannot meet another look's. */
        for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id.startsWith('id="cherry')).toBe(true);
      }
    }
    /* The same picture every time. */
    expect(scenery(393, 852)).toBe(scenery(393, 852));
    expect(petalPath(12)).not.toContain("NaN");
  });

  it("keeps its markup light enough for the phone to read on every tab", () => {
    const xml = scenery(393, 852);
    expect(xml.length).toBeLessThan(100_000);
    expect((xml.match(/<[a-zA-Z]/g) ?? []).length).toBeLessThan(350);
    expect(xml).not.toContain("<use");
    const more = opened(393, 852);
    expect(more.length).toBeLessThan(50_000);
    expect((more.match(/<[a-zA-Z]/g) ?? []).length).toBeLessThan(350);
  });

  it("renders the scenery and the drift", async () => {
    await render(<cherry.Scenery w={393} h={852} still={false} />);
    expect(screen.getByTestId("cherry-scenery")).toBeTruthy();
    await cleanup();
    await render(<cherry.Drift w={393} h={852} />);
    const petals = screen.getAllByTestId("cherry-drift").length;
    expect(petals).toBeGreaterThanOrEqual(9);
    expect(petals).toBeLessThanOrEqual(14);
    await cleanup();
  });

  it("celebrates with a shower, and rests in full bloom under Reduce Motion", async () => {
    await render(<cherry.Celebrate w={393} h={852} still={false} />);
    expect(screen.getByTestId("cherry-opened")).toBeTruthy();
    expect(screen.getAllByTestId("cherry-shower").length).toBeGreaterThan(20);
    await cleanup();
    await render(<cherry.Celebrate w={393} h={852} still />);
    expect(screen.getByTestId("cherry-opened")).toBeTruthy();
    expect(screen.queryByTestId("cherry-shower")).toBeNull();
    await cleanup();
  });

  it("has a glyph", async () => {
    await render(<cherry.Icon color="red" size={24} />);
    expect(screen.toJSON()).toBeTruthy();
    await cleanup();
  });
});
