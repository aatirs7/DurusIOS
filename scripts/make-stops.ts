/*
  Where the stop signs of the printed mushaf stand (a friend's ask, 28 Dec).

  Tanzil offers its Uthmani text with and without them. The app's text
  (assets/quran/uthmani.json) is the one without, and its words are counted by
  the recitation, the tajweed and the memorization test, so it stays as it is.
  This takes only the signs out of the other file: for each ayah, after which
  word, and which sign. It fails unless taking the signs out of Tanzil's marked
  text gives the app's text exactly, for all 6,236 ayahs.

  Usage:
    1. Download, agreeing to the terms on tanzil.net:
       https://tanzil.net/pub/download/index.php?marks=true&quranType=uthmani&outType=txt-2&agree=true
    2. npx tsx scripts/make-stops.ts <quran-uthmani-marks.txt> <YYYY-MM-DD>
*/
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const [path, downloaded] = process.argv.slice(2);
if (!path || !/^\d{4}-\d{2}-\d{2}$/.test(downloaded ?? "")) {
  console.error("usage: make-stops.ts <quran-uthmani-marks.txt> <YYYY-MM-DD>");
  process.exit(1);
}
const root = resolve(__dirname, "..");
const ours = JSON.parse(readFileSync(resolve(root, "assets/quran/uthmani.json"), "utf8")) as { version: string; text: string[] };
const raw = readFileSync(path, "utf8");
const version = /Tanzil Quran Text \(([^)]+)\)/.exec(raw)?.[1];
if (version !== ours.version) throw new Error(`Versions differ: ${version} and ${ours.version}`);
const notice = raw
  .split("\n")
  .filter((l) => l.startsWith("#"))
  .map((l) => l.replace(/\r$/, ""))
  .join("\n");
const lines = [...raw.matchAll(/^\d+\|\d+\|(.*)$/gm)].map((m) => m[1].replace(/\r$/, ""));
if (lines.length !== 6236 || ours.text.length !== 6236) throw new Error("Expected 6236 ayahs");

const SIGN = /^[\u06D6-\u06DC]$/;
const stops: Record<string, [number, string][]> = {};
let n = 0;
lines.forEach((line, g) => {
  const words: string[] = [];
  const at: [number, string][] = [];
  for (const w of line.split(" ")) {
    if (SIGN.test(w)) at.push([words.length, w]);
    else words.push(w);
  }
  if (words.join(" ") !== ours.text[g]) throw new Error(`Ayah ${g} differs without its signs`);
  if (at.some(([k]) => k === 0)) throw new Error(`Ayah ${g} opens with a sign`);
  if (at.length > 0) stops[g] = at;
  n += at.length;
});
writeFileSync(resolve(root, "assets/quran/stops.json"), JSON.stringify({ source: "Tanzil Project, tanzil.net", version, downloaded, notice, use: "stop signs: ayah from 0, after which word of its line, which sign", stops }));
console.log(`ok: ${n} signs in ${Object.keys(stops).length} ayahs`);
