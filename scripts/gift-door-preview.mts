/* Draws the welcome's door to a PNG:  npx tsx scripts/gift-door-preview.mts <out.png> [w h] */
import { writeFileSync } from "node:fs";

import { Resvg } from "@resvg/resvg-js";

import { leafOf, surround } from "../src/gift/art/door.ts";

const [out, W = "393", H = "852"] = process.argv.slice(2);
const w = Number(W);
const h = Number(H);
const half = (side: "left" | "right", looks: never[]) => `<svg x="${side === "left" ? 0 : w / 2}" width="${w / 2}" height="${h}" viewBox="${side === "left" ? 0 : w / 2} 0 ${w / 2} ${h}">${leafOf(w, h, side, looks).replaceAll("gl-", `gl${side[0]}-`)}</svg>`;
writeFileSync(out, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${half("left", ["dubai", "jade"] as never)}${half("right", ["mughal", "chicago"] as never)}${surround(w, h)}</svg>`, { fitTo: { mode: "width", value: w * 2 } }).render().asPng());
