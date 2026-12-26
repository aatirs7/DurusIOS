import { cleanup, render, screen } from "@testing-library/react-native";
import { parse } from "react-native-svg";

import { flare, light, lightBox, lights, lamps, layout, scenery } from "./art/lanterns";
import { lanterns } from "./lanterns";

const SIZES: [number, number][] = [
  [320, 568],
  [375, 667],
  [393, 852],
  [430, 932],
];

function clean(xml: string, w: number, h: number) {
  expect(xml.length).toBeGreaterThan(200);
  expect(xml).not.toMatch(/NaN|undefined|Infinity|<svg|<filter|<mask|#ffffff|#000000/i);
  /* Its gradients carry the look's name, so they cannot meet another scene's. */
  for (const id of xml.match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="lanterns-/);
  /* Every gradient it paints with is one it defines. */
  const made = new Set((xml.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1)));
  for (const use of xml.match(/url\(#([^)]+)\)/g) ?? []) expect(made.has(use.slice(5, -1))).toBe(true);
  const tree = parse(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${xml}</svg>`);
  expect(tree?.children.length).toBeGreaterThan(0);
}

describe("the Lantern night look", () => {
  let errors: jest.SpyInstance;
  beforeEach(() => {
    /* SvgXml logs a parse failure instead of throwing, so a quiet console is part of the test. */
    errors = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(async () => {
    await cleanup();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("draws clean markup at every phone size", () => {
    for (const [w, h] of SIZES) {
      clean(scenery(w, h), w, h);
      clean(lights(w, h), w, h);
      for (const l of lamps(w, h)) {
        const b = lightBox(l);
        clean(light(l), b.w, b.h);
        const f = flare(l);
        clean(f.xml, f.size, f.size);
      }
    }
  });

  it("keeps the arcade whole and the middle of the screen clear", () => {
    for (const [w, h] of SIZES) {
      const L = layout(w, h);
      /* The arches spring above the street, with jambs under them. */
      expect(L.spring).toBeLessThan(L.G - 14);
      expect(L.apex).toBeGreaterThan(L.P);
      /* Nothing on the ground rises into the middle band: the minaret's tip is the highest point. */
      expect(L.mTop).toBeGreaterThanOrEqual(h * 0.57);
      expect(L.P).toBeGreaterThan(h * 0.6);
      /* The strings stay in the top of the screen. */
      for (const l of lamps(w, h)) {
        if (l.hy < L.P) expect(l.y + 6.1 * l.s).toBeLessThan(h * 0.2);
      }
    }
  });

  it("hangs a lantern in every arch, one at every pier and fourteen along the strings, each lit in its own turn", () => {
    for (const [w, h] of SIZES) {
      const L = layout(w, h);
      const ls = lamps(w, h);
      expect(ls).toHaveLength(14 + L.n + L.n - 1);
      expect(ls.map((l) => l.order).sort((a, b) => a - b)).toEqual(ls.map((_, k) => k));
    }
  });

  it("renders the scenery, moving and still", async () => {
    await render(<lanterns.Scenery w={393} h={852} still={false} />);
    expect(screen.getByTestId("lanterns-scenery")).toBeTruthy();
    expect(screen.getAllByTestId("lanterns-glow")).toHaveLength(lamps(393, 852).length);
    await cleanup();
    await render(<lanterns.Scenery w={393} h={852} still />);
    expect(screen.getByTestId("lanterns-lit")).toBeTruthy();
    expect(screen.queryAllByTestId("lanterns-glow")).toHaveLength(0);
  });

  it("drifts a dozen motes", async () => {
    await render(<lanterns.Drift w={393} h={852} />);
    expect(screen.getAllByTestId("lanterns-mote")).toHaveLength(12);
  });

  it("celebrates, moving and still", async () => {
    await render(<lanterns.Celebrate w={393} h={852} still={false} />);
    expect(screen.getByTestId("lanterns-full")).toBeTruthy();
    expect(screen.getAllByTestId("lanterns-flare")).toHaveLength(lamps(393, 852).length);
    await cleanup();
    await render(<lanterns.Celebrate w={393} h={852} still />);
    expect(screen.getByTestId("lanterns-full")).toBeTruthy();
    expect(screen.queryAllByTestId("lanterns-flare")).toHaveLength(0);
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<lanterns.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
  });
});
