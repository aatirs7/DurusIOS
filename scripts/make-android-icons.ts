/*
  Generates the Android launcher and notification icons.

  Kept apart from make-brand-assets.ts so that running this never rewrites the
  iOS icons or the splash: it writes only the android-* files.

  An adaptive icon is a 108dp layer of which the launcher shows a masked piece.
  Only the middle 66dp circle is safe from every mask (circle, squircle,
  teardrop), so the mark is drawn smaller here than on the iOS icon: its ink
  box, 2.107 by 0.974 font sizes, has a diagonal of 2.32, and at a font size of
  0.235 of the canvas that diagonal is 0.545 of the canvas, inside the 0.611
  safe circle with room to spare.

  The mark's geometry (the word, the two dammas and their offsets) is the same
  as make-brand-assets.ts and must stay in step with it. See that file for how
  the numbers were measured.

  Run with: npx tsx scripts/make-android-icons.ts
*/

import { Resvg } from "@resvg/resvg-js";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const FONT = join(__dirname, "..", "assets", "fonts", "Amiri-Regular.ttf");
const OUT = join(__dirname, "..", "assets", "brand");

/* Must match src/theme/tokens.ts and make-brand-assets.ts. */
const LAPIS_LIGHT = "#2A4A8B";
const WHITE = "#FFFFFF";

const WORD = "دروس";
const DAMMA = "&#x064F;";
const DAL_DAMMA = { dx: 0.65, dy: 0.4 };
const RA_DAMMA = { dx: 0.15, dy: 0.5067 };
const INK_ABOVE_BASELINE = 0.7467;
const INK_BELOW_BASELINE = 0.2267;
const CENTRE_ABOVE_BASELINE = (INK_ABOVE_BASELINE - INK_BELOW_BASELINE) / 2;

function markSvg(cx: number, baseline: number, fontSize: number, fill: string): string {
  const damma = (o: { dx: number; dy: number }) =>
    `<text x="${cx + o.dx * fontSize}" y="${baseline + o.dy * fontSize}" text-anchor="middle"
        font-family="Amiri" font-size="${fontSize}" fill="${fill}">${DAMMA}</text>`;
  return `<text x="${cx}" y="${baseline}" text-anchor="middle"
        direction="rtl" font-family="Amiri" font-size="${fontSize}"
        fill="${fill}">${WORD}</text>
  ${damma(DAL_DAMMA)}
  ${damma(RA_DAMMA)}`;
}

/* The mark alone on a transparent square, at `fraction` of the canvas per font size. */
function layerSvg(size: number, fraction: number, fill: string): string {
  const fontSize = Math.round(size * fraction);
  const baseline = Math.round(size / 2 + CENTRE_ABOVE_BASELINE * fontSize);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${markSvg(size / 2, baseline, fontSize, fill)}
</svg>`;
}

function render(svg: string, width: number): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { fontFiles: [FONT], loadSystemFonts: false, defaultFontFamily: "Amiri" },
  });
  return Buffer.from(resvg.render().asPng());
}

function write(name: string, buf: Buffer) {
  writeFileSync(join(OUT, name), buf);
  console.log(`  ${name}  ${(buf.length / 1024).toFixed(1)}KB`);
}

console.log("android icons:");

const SAFE = 0.235;
/* Lapis on the paper colour app.json paints behind it. */
write("android-icon-foreground.png", render(layerSvg(1024, SAFE, LAPIS_LIGHT), 1024));
/* Themed icons (Android 13): the system tints this, so only its shape matters. */
write("android-icon-monochrome.png", render(layerSvg(1024, SAFE, WHITE), 1024));
/* Status bar: white on clear, filling the square, since nothing masks it. */
write("android-notification-icon.png", render(layerSvg(96, 0.42, WHITE), 96));
