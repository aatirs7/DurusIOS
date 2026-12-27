/*
  The two pictures Google Play asks for that are not screenshots: a 512 icon
  and a 1024 by 500 banner. Writes only assets/store/play-*.

  Run with: npx tsx scripts/make-play-art.ts
*/
import { Resvg } from "@resvg/resvg-js";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");
const out = join(root, "assets", "store");
mkdirSync(out, { recursive: true });
const img = (name: string) => `data:image/png;base64,${readFileSync(join(root, "assets", "brand", name)).toString("base64")}`;
const png = (svg: string, width: number) => Buffer.from(new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng());

/* Must match the paper colour in src/theme/tokens.ts and app.json. */
const PAPER = "#F6F4EF";

writeFileSync(join(out, "play-icon-512.png"), png(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 512"><rect width="512" height="512" fill="${PAPER}"/><image xlink:href="${img("icon.png")}" width="512" height="512"/></svg>`, 512));
writeFileSync(join(out, "play-banner-1024x500.png"), png(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1024 500"><rect width="1024" height="500" fill="${PAPER}"/><image xlink:href="${img("android-icon-foreground.png")}" x="162" y="-100" width="700" height="700"/></svg>`, 1024));
