import { parse } from "react-native-svg";

import { PRIVATE_KEYS } from "@/theme/tokens";

/* Every look's still scenery is markup the app's own SVG reader accepts, at each phone size, and light enough to read in quickly. */
const SIZES = [
  [320, 568],
  [375, 667],
  [393, 852],
  [430, 932],
] as const;

describe.each(PRIVATE_KEYS)("%s scenery", (look) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const art = require(`./art/${look}`) as { scenery: (w: number, h: number) => string };
  it.each(SIZES)("parses at %i by %i", (w, h) => {
    const inner = art.scenery(w, h);
    expect(inner.length).toBeGreaterThan(500);
    expect(inner.length).toBeLessThan(110_000);
    expect(inner).not.toMatch(/NaN|undefined|Infinity|#ffffff|#000000/i);
    const ast = parse(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`);
    expect(ast).not.toBeNull();
    expect(ast?.children.length).toBeGreaterThan(0);
  });
});
