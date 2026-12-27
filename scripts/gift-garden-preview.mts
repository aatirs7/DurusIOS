/* Draws the garden the welcome begins in to a PNG:  npx tsx scripts/gift-garden-preview.mts <out.png> [w h] */
import { writeFileSync } from "node:fs";

import { Resvg } from "@resvg/resvg-js";

import { border, canopy, grove, vista } from "../src/gift/art/garden.ts";

const [out, W = "393", H = "852"] = process.argv.slice(2);
const w = Number(W);
const h = Number(H);
const layers = [vista(w, h), grove("l", w, h), grove("r", w, h), canopy("l", w), canopy("r", w), border("l", w, h), border("r", w, h)];
console.log("size of each layer", layers.map((x) => x.length).join(" "), "paths", layers.map((x) => x.split("<path").length).join(" "));
writeFileSync(out, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${layers.join("")}</svg>`, { fitTo: { mode: "width", value: w * 2 } }).render().asPng());
