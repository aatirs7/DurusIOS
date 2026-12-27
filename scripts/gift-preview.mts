/*
  Draws the still parts of the gift's welcome to PNGs, to look at them
  without a phone:  npx tsx scripts/gift-preview.mts <folder>
*/
import { writeFileSync } from "node:fs";

import { Resvg } from "@resvg/resvg-js";

import * as A from "../src/gift/art/sky.ts";
import { GIFT_SKY as N } from "../src/theme/tokens.ts";

const dir = process.argv[2];
const w = 393;
const h = 852;
const save = (name: string, body: string) => writeFileSync(`${dir}/${name}.png`, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`, { fitTo: { mode: "width", value: w * 2 } }).render().asPng());
const { tall } = A.ground(w);
for (const t of ["night", "dawn"] as const) {
  const c = N[t];
  save(t, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.top}"/><stop offset="0.5" stop-color="${c.mid}"/><stop offset="0.8" stop-color="${c.low}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#s)"/>${t === "night" ? A.stars(w, h * 0.7, 0) + A.stars(w, h * 0.7, 1) : ""}<g transform="translate(0 ${h - tall})">${A.horizon(w, t)}${t === "night" ? A.lamps(w) : ""}</g>`);
}
