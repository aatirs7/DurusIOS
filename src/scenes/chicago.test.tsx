import { cleanup, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { parse } from "react-native-svg";

import { back, beacons, BOAT, boat, BOAT_SIZE, front, GLEAM_GROUPS, gleams, glints, layout, LIGHT_GROUPS, lights, scenery, wave, WAVE_BANDS, wheel, windows } from "./art/chicago";
import { chicago } from "./chicago";

const SIZES = [
  [320, 568],
  [375, 667],
  [393, 852],
  [430, 932],
] as const;

const range = (n: number) => Array.from({ length: n }, (_, k) => k);

describe("the Chicago lakefront look", () => {
  it("draws clean markup for small and large phones", () => {
    for (const [w, h] of SIZES) {
      const pieces = [
        scenery(w, h),
        back(w, h),
        front(w, h),
        wheel(30),
        boat(3),
        ...range(LIGHT_GROUPS).map((g) => lights(w, h, g)),
        ...range(GLEAM_GROUPS).map((g) => gleams(w, h, g)),
        ...range(WAVE_BANDS).map((k) => wave(w, h, k)),
      ];
      for (const xml of pieces) {
        expect(xml.length).toBeGreaterThan(200);
        expect(xml).not.toMatch(/NaN|undefined|Infinity|#ffffff|#000000/i);
        expect(xml).not.toMatch(/<svg|<filter|<mask|<text/);
        /* Its gradients carry the look's name, so they cannot meet another scene's, and none is made twice. */
        const ids = (xml.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1));
        for (const id of ids) expect(id).toMatch(/^chicago/);
        expect(new Set(ids).size).toBe(ids.length);
        /* Every gradient it paints with is one it defines. */
        for (const use of xml.match(/url\(#([^)]+)\)/g) ?? []) expect(ids).toContain(use.slice(5, -1));
        expect(parse(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${xml}</svg>`)?.children.length).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the skyline under the middle and everything above the tab bar", () => {
    for (const [w, h] of SIZES) {
      const L = layout(w, h);
      expect(L.top).toBeGreaterThanOrEqual(h * 0.5);
      for (const b of beacons(w, h)) expect(b.y).toBeGreaterThanOrEqual(L.top);
      expect(L.wheel.x + L.wheel.r).toBeLessThan(w);
      expect(L.wheel.y + L.wheel.r).toBeLessThan(L.deck);
      expect(L.lane + (BOAT.ht - BOAT.line) * L.s * BOAT_SIZE).toBeLessThan(L.foot);
      for (const g of glints(w, h)) expect(g.y).toBeLessThan(L.foot);
    }
  });

  it("lights every window once, and many more for the celebration", () => {
    const all = windows(393, 852);
    const panes = (xml: string) => (xml.match(/z/g) ?? []).length;
    const grouped = range(LIGHT_GROUPS).reduce((sum, g) => sum + panes(lights(393, 852, g)), 0);
    expect(grouped).toBeGreaterThan(all.length * 0.4);
    expect(grouped).toBeLessThan(all.length);
    expect(windows(393, 852, true).length).toBeGreaterThan(all.length * 1.8);
  });

  it("renders the scenery, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<chicago.Scenery w={393} h={852} still={still} />);
      expect(screen.getByTestId("chicago-scenery")).toBeTruthy();
      expect(screen.getByTestId("chicago-front")).toBeTruthy();
      expect(screen.getByTestId("chicago-wheel")).toBeTruthy();
      expect(screen.getByTestId("chicago-boat")).toBeTruthy();
      expect(screen.getAllByTestId("chicago-windows")).toHaveLength(LIGHT_GROUPS);
      expect(screen.queryAllByTestId("chicago-shimmer")).toHaveLength(still ? 0 : GLEAM_GROUPS);
      expect(screen.queryAllByTestId("chicago-beacons")).toHaveLength(still ? 0 : 2);
      await cleanup();
    }
  });

  it("drifts seven seeds of light and four glints", async () => {
    await render(<chicago.Drift w={393} h={852} />);
    expect(screen.getAllByTestId("chicago-seed")).toHaveLength(7);
    expect(screen.getAllByTestId("chicago-glint")).toHaveLength(4);
    await cleanup();
  });

  it("celebrates with a wave of light, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<chicago.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("chicago-scenery")).toBeTruthy();
      const bands = screen.getAllByTestId("chicago-wave");
      expect(bands).toHaveLength(WAVE_BANDS);
      /* Under Reduce Motion the whole skyline is already lit. */
      if (still) for (const b of bands) expect(StyleSheet.flatten(b.props.style).opacity).toBeCloseTo(0.82, 2);
      await cleanup();
    }
  });

  it("sends up fireworks: a few in the drift, a full show for the celebration, three held still", async () => {
    for (const [body, count] of [
      [<chicago.Drift key="d" w={393} h={852} />, 3],
      [<chicago.Celebrate key="c" w={393} h={852} still={false} />, 8],
      [<chicago.Celebrate key="s" w={393} h={852} still />, 3],
    ] as const) {
      await render(body);
      expect(screen.getAllByTestId("chicago-firework")).toHaveLength(count);
      await cleanup();
    }
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<chicago.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
    await cleanup();
  });
});
