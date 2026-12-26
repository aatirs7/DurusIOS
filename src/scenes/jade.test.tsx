import { cleanup, render, screen } from "@testing-library/react-native";

import { layout, mist, raftPath, scenery, sunburst, TOWER } from "./art/jade";
import { jade } from "./jade";

describe("the Jade mountains look", () => {
  it("draws its scenery for small and large phones", () => {
    for (const [w, h] of [
      [320, 568],
      [393, 852],
      [430, 932],
    ]) {
      for (const xml of [scenery(w, h), mist(w, h, 0), mist(w, h, 1), sunburst(w, h)]) {
        expect(xml.length).toBeGreaterThan(500);
        expect(xml).not.toContain("NaN");
        expect(xml).not.toContain("undefined");
        expect(xml).not.toContain("<svg");
        /* Its gradients carry the look's name, so they cannot meet another scene's. */
        for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="jade/);
        /* Every gradient it paints with is one it defines. */
        const made = new Set((xml.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1)));
        for (const use of xml.match(/url\(#([^)]+)\)/g) ?? []) expect(made.has(use.slice(5, -1))).toBe(true);
      }
      /* The mosque's tower keeps under the middle of the screen: its tip is below 60% of the height. */
      const { u, by } = layout(w, h);
      expect(by - TOWER * u).toBeGreaterThanOrEqual(h * 0.6);
      /* The raft's river runs in the lower part of the screen. */
      const r = raftPath(w, h);
      for (const y of [r.y0, r.y1, r.y2]) expect(y).toBeGreaterThan(h * 0.7);
    }
  });

  it("renders the scenery and its mist, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<jade.Scenery w={393} h={852} still={still} />);
      expect(screen.getByTestId("jade-scenery")).toBeTruthy();
      expect(screen.getAllByTestId("jade-mist")).toHaveLength(2);
      await cleanup();
    }
  });

  it("drifts a raft and ten petals", async () => {
    await render(<jade.Drift w={393} h={852} />);
    expect(screen.getByTestId("jade-raft")).toBeTruthy();
    expect(screen.getAllByTestId("jade-petal")).toHaveLength(10);
    await cleanup();
  });

  it("celebrates, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<jade.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("jade-scenery")).toBeTruthy();
      expect(screen.getByTestId("jade-sunburst")).toBeTruthy();
      expect(screen.getAllByTestId("jade-mist")).toHaveLength(2);
      expect(screen.getAllByTestId("jade-settling")).toHaveLength(14);
      await cleanup();
    }
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<jade.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
    await cleanup();
  });
});
