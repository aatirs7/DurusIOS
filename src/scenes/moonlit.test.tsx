import { cleanup, render, screen } from "@testing-library/react-native";
import { parse } from "react-native-svg";

import { brightStars, lanterns, risers, scenery, skyLantern, twinkles } from "./art/moonlit";
import { moonlit } from "./moonlit";

const SIZES: [number, number][] = [
  [320, 568],
  [393, 852],
  [430, 932],
];

describe("the moonlit garden", () => {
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
      for (const xml of [scenery(w, h), brightStars(w, h), skyLantern(11)]) {
        expect(xml.length).toBeGreaterThan(200);
        expect(xml).not.toContain("NaN");
        expect(xml).not.toContain("undefined");
        expect(xml).not.toContain("Infinity");
        expect(xml).not.toContain("<filter");
        /* The app draws it with react-native-svg's own parser, which must read every piece. */
        const tree = parse(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${xml}</svg>`);
        expect(tree?.children.length).toBeGreaterThan(1);
      }
      /* Every gradient is the look's own, so two scenes on one screen never share an id. */
      for (const id of scenery(w, h).match(/id="[^"]+"/g) ?? []) expect(id).toMatch(/^id="moonlit-/);
    }
  });

  it("keeps the middle of the screen clear", () => {
    for (const [w, h] of SIZES) {
      /* The cord of lanterns hangs in the garden, above the tab bar. */
      for (const l of lanterns(w, h)) {
        expect(l.y).toBeGreaterThan(h * 0.57);
        expect(l.y + l.s * 4).toBeLessThan(h - 84);
      }
      for (const t of twinkles(w, h)) expect(t.y).toBeLessThan(h * 0.16);
      /* The risen lanterns rest clear of the words: high up across the middle, lower only in the side lanes. */
      for (const r of risers(w, h)) {
        const side = r.x < w * 0.2 || r.x > w * 0.8;
        expect(r.y + r.s * 1.3).toBeLessThan(h * (side ? 0.4 : 0.14));
        expect(r.rest).toBeGreaterThan(0);
        expect(r.rest).toBeLessThanOrEqual(1);
        expect(r.from).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it("stands still under Reduce Motion and breathes otherwise", async () => {
    await render(<moonlit.Scenery w={393} h={852} still />);
    expect(screen.getByTestId("moonlit-scenery")).toBeTruthy();
    expect(screen.queryAllByTestId("moonlit-pulse")).toHaveLength(0);
    expect(screen.queryAllByTestId("moonlit-twinkle")).toHaveLength(0);
    await cleanup();
    await render(<moonlit.Scenery w={393} h={852} still={false} />);
    expect(screen.getAllByTestId("moonlit-pulse")).toHaveLength(4);
    expect(screen.getAllByTestId("moonlit-twinkle")).toHaveLength(3);
  });

  it("sends up fireflies", async () => {
    await render(<moonlit.Drift w={393} h={852} />);
    const flies = screen.getAllByTestId("moonlit-firefly");
    expect(flies.length).toBeGreaterThanOrEqual(9);
    expect(flies.length).toBeLessThanOrEqual(14);
  });

  it("celebrates, moving or still", async () => {
    for (const still of [true, false]) {
      await render(<moonlit.Celebrate w={393} h={852} still={still} />);
      expect(screen.getByTestId("moonlit-celebrate")).toBeTruthy();
      expect(screen.getByTestId("moonlit-shine")).toBeTruthy();
      expect(screen.getAllByTestId("moonlit-riser")).toHaveLength(risers(393, 852).length);
      await cleanup();
    }
  });

  it("has its glyph", async () => {
    await render(<moonlit.Icon color="red" size={18} />);
    expect(screen.toJSON()).toBeTruthy();
  });
});
