import { cleanup, render, screen } from "@testing-library/react-native";
import { parse } from "react-native-svg";

import { SCENE_SKY, THEMES } from "@/theme/tokens";

import { above, back, bloom, BOATS, boat, boatAt, flock, GLEAM_GROUPS, gleams, glints, glow, lamps, layout, near, scenery, swimmers, wave, WAVE_STEPS } from "./art/mughal";
import { mughal } from "./mughal";

/* The phones, and the small whole scene behind the welcome's round windows. */
const SIZES = [
  [150, 325],
  [320, 568],
  [375, 667],
  [393, 852],
  [430, 932],
] as const;

/* WCAG contrast of two hex colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("the Bhopal lake look", () => {
  it("draws each layer as markup the app's own SVG reader accepts, with ids of its own", () => {
    for (const [w, h] of SIZES) {
      const layers = [scenery(w, h), back(w, h), near(w, h), above(w, h), swimmers(w, h), glow(w, h), bloom(w, h), boat(3, true), boat(3, false)];
      for (let g = 0; g < GLEAM_GROUPS; g++) layers.push(gleams(w, h, g));
      for (let k = 0; k < WAVE_STEPS; k++) layers.push(wave(w, h, k));
      for (const xml of layers) {
        expect(xml.length).toBeGreaterThan(300);
        expect(xml.length).toBeLessThan(110_000);
        expect(xml).not.toMatch(/NaN|undefined|Infinity|<svg|#ffffff|#000000/i);
        /* Its gradients and clips carry the look's name, so they cannot meet another scene's. */
        const ids = (xml.match(/id="([^"]+)"/g) ?? []).map((s) => s.slice(4, -1));
        for (const id of ids) expect(id).toMatch(/^mughal/);
        /* None is made twice, and every one used is one it defines. */
        const made = new Set(ids);
        expect(made.size).toBe(ids.length);
        for (const use of xml.match(/url\(#([^)]+)\)/g) ?? []) expect(made.has(use.slice(5, -1))).toBe(true);
        expect(parse(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${xml}</svg>`)?.children.length).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the middle of the screen for the text", () => {
    for (const [w, h] of SIZES) {
      const L = layout(w, h);
      /* Only the slim minarets rise over the foot of the middle band; the domes keep under them. */
      expect(L.top).toBeGreaterThanOrEqual(h * 0.525);
      expect(L.mass).toBeGreaterThanOrEqual(h * 0.585);
      /* The mosque stands in the middle, whole, with its focus inside it. */
      expect(L.focus.x).toBe(w / 2);
      expect(L.focus.y).toBeGreaterThan(L.mass);
      expect(L.focus.y).toBeLessThan(L.by);
      for (const p of lamps(w, h)) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(w);
        expect(p.y).toBeGreaterThan(L.top);
        expect(p.y).toBeLessThan(L.by);
      }
      /* The birds rest on the lake, over the tab bar, and come to rest in the sky above the middle. */
      for (const b of flock(w, h)) {
        expect(b.x).toBeGreaterThan(0);
        expect(b.x).toBeLessThan(w);
        expect(b.y).toBeGreaterThan(L.by);
        expect(b.y).toBeLessThan(L.foot);
        expect(b.ty).toBeLessThan(h * 0.4);
      }
      for (const g of glints(w, h)) {
        expect(g.y).toBeGreaterThan(L.by);
        expect(g.y).toBeLessThan(L.foot);
      }
      BOATS.forEach((_, k) => expect(boatAt(w, h, k).left).toBeGreaterThan(0));
    }
  });

  it("reads well: its inks against each color of its sky", () => {
    const { ink, inkSoft } = THEMES.mughal.colors;
    for (const sky of Object.values(SCENE_SKY.mughal)) {
      expect(contrast(ink, sky)).toBeGreaterThanOrEqual(7);
      expect(contrast(inkSoft, sky)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("renders the scenery, moving and still", async () => {
    for (const still of [false, true]) {
      await render(<mughal.Scenery w={393} h={852} still={still} />);
      for (const id of ["mughal-scenery", "mughal-glow", "mughal-resting", "mughal-lotus", "mughal-bough"]) expect(screen.getByTestId(id)).toBeTruthy();
      expect(screen.getAllByTestId("mughal-boat")).toHaveLength(2);
      expect(screen.queryAllByTestId("mughal-shimmer")).toHaveLength(still ? 0 : GLEAM_GROUPS);
      await cleanup();
    }
  });

  it("drifts petals, a skein of birds and glints", async () => {
    await render(<mughal.Drift w={393} h={852} />);
    expect(screen.getAllByTestId("mughal-petal")).toHaveLength(7);
    expect(screen.getAllByTestId("mughal-glint")).toHaveLength(4);
    expect(screen.getByTestId("mughal-skein")).toBeTruthy();
    await cleanup();
  });

  it("celebrates, moving and still", async () => {
    expect(flock(393, 852)).toHaveLength(8);
    for (const still of [false, true]) {
      await render(<mughal.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("mughal-scenery")).toBeTruthy();
      expect(screen.getAllByTestId("mughal-lamps")).toHaveLength(WAVE_STEPS);
      expect(screen.getAllByTestId("mughal-rising")).toHaveLength(8);
      await cleanup();
    }
  });

  it("has its glyph", async () => {
    const { toJSON } = await render(<mughal.Icon color="red" size={24} />);
    expect(toJSON()).toBeTruthy();
    await cleanup();
  });
});
