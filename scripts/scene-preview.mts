/*
  Draws a private look's still scenery to a PNG, to look at it without a
  phone: its sky, the scenery, the glass tiles, and some sample text in the
  theme's ink so legibility can be judged.

    npx tsx scripts/scene-preview.mts <look> <out.png> [width] [height]
*/
import { writeFileSync } from "node:fs";

import { Resvg } from "@resvg/resvg-js";

import { SCENE_SKY, THEMES, type PrivateKey } from "../src/theme/tokens.ts";

const [look, out, W = "393", H = "852"] = process.argv.slice(2) as [PrivateKey, string, string?, string?];
const w = Number(W);
const h = Number(H);
const art = (await import(`../src/scenes/art/${look}.ts`)) as { scenery: (w: number, h: number) => string };
const sky = SCENE_SKY[look];
const c = THEMES[look].colors;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky.top}"/><stop offset="0.55" stop-color="${sky.mid}"/><stop offset="1" stop-color="${sky.low}"/></linearGradient>
<pattern id="tiles" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="white" opacity="0.07"/><path d="M0 0.4H7M0.4 0V7" stroke="white" stroke-width="0.7" opacity="0.38"/><path d="M0 6.6H7M6.6 0V7" stroke="navy" stroke-width="0.6" opacity="0.1"/></pattern>
</defs>
<rect width="${w}" height="${h}" fill="url(#sky)"/>
${art.scenery(w, h)}
<rect width="${w}" height="${h}" fill="url(#tiles)"/>
<text x="${w / 2}" y="150" text-anchor="middle" font-family="Arial" font-size="30" font-weight="bold" fill="${c.ink}">Assalamu alaykum</text>
<rect x="24" y="190" width="${w - 48}" height="54" rx="27" fill="${c.surface}" opacity="0.9"/>
<text x="48" y="223" font-family="Arial" font-size="16" fill="${c.inkFaint}">Search the Quran</text>
<text x="${w / 2}" y="${h * 0.62}" text-anchor="middle" font-family="Arial" font-size="17" fill="${c.ink}">Text that sits over the scenery</text>
<text x="${w / 2}" y="${h * 0.62 + 26}" text-anchor="middle" font-family="Arial" font-size="14" fill="${c.inkSoft}">and a softer line under it</text>
<rect x="0" y="${h - 84}" width="${w}" height="84" fill="${c.surface}" opacity="0.82"/>
</svg>`;

writeFileSync(out, new Resvg(svg, { fitTo: { mode: "width", value: w * 2 } }).render().asPng());
console.log("wrote", out);
