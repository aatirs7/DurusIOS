/* Draws each layer of the walk to the castle to its own PNG, with where it goes, for looking at outside the app:  npx tsx scripts/gift-walk-preview.mts <folder> [w h] [only these names ...] */
import { mkdirSync, writeFileSync } from "node:fs";

import { Resvg } from "@resvg/resvg-js";

import { approach, castleFront, mist, post, POSTS, views, type Box } from "../src/gift/art/castle.ts";
import { avenue, border, canopy, grove, heavens, lawn } from "../src/gift/art/garden.ts";

const [dir, W = "393", H = "852", ...only] = process.argv.slice(2);
const w = Number(W);
const h = Number(H);
mkdirSync(dir, { recursive: true });
const cam = approach(w, h);
const v = views(w, h);
const screen: Box = { x: 0, y: 0, w, h };
const looks = ["dubai", "mughal", "jade", "chicago"] as const;
/* Name, where it is, how wide it is drawn (as in the app, at two pixels to a point). */
const layers: Record<string, readonly [() => string, Box, number]> = {
  sky: [() => heavens(w, h), screen, w * 2],
  lawn: [() => lawn(w, h), screen, w * 2],
  road: [() => avenue(w, h, cam), screen, w * 2],
  all: [() => castleFront(w, h, looks), v.all, v.all.w * 0.18 * 2],
  near: [() => castleFront(w, h, looks), v.near, v.near.w * 0.4 * 2],
  mist: [() => mist(w, h), screen, w],
  groves: [() => grove("l", w, h) + grove("r", w, h), screen, w * 2],
  boughs: [() => canopy("l", w) + canopy("r", w), screen, w * 2],
  border: [() => border("l", w, h) + border("r", w, h), screen, w * 2],
  ...Object.fromEntries(([0, 1, 2, 3] as const).map((k) => [`post${k}`, [() => post(k, 200), { x: 0, y: 0, w: 200, h: 200 }, 400] as const])),
};
for (const [name, [draw, b, wide]] of Object.entries(layers)) {
  if (only.length && !only.includes(name)) continue;
  const xml = draw();
  writeFileSync(`${dir}/${name}.png`, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w}" height="${b.h}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}">${xml}</svg>`, { fitTo: { mode: "width", value: Math.round(wide) } }).render().asPng());
  console.log(name, "size", xml.length);
}
writeFileSync(`${dir}/plan.json`, JSON.stringify({ w, h, cam, posts: POSTS, box: Object.fromEntries(Object.entries(layers).map(([k, l]) => [k, l[1]])) }));
