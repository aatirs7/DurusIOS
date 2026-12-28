/* real.mts <part> <of>: real people, each clip marked correct or incorrect by listeners (words and vowels, not tajweed). What does the app's checker say of them? */
import { readFileSync } from "node:fs";
import { WORK, index, recite } from "./lib.mts";
const [part, of] = process.argv.slice(2).map(Number);
const SURAH: Record<string, number> = { "Al-Faatihah": 1, "Al-Ikhlas": 112, "An-Nas": 114, "Al-Kafiroon": 109, "Al-Falaq": 113, "Al-Kauthar": 108, "Al-Asr": 103, "Al-Masad": 111, "Al-Humazah": 104, "An-Nasr": 110, "Al-Qadr": 97, "Al-Fil": 105, "Al-Maaoon": 107, "Quraish": 106 };
/* Letters only, so the two spellings meet: no marks, no alif, no hamza. */
const bare = (s: string) => s.normalize("NFKD").replace(/[ىیئ]/g, "ي").replace(/ؤ/g, "و").replace(/ة/g, "ه").replace(/ک/g, "ك").replace(/[^بتثجحخدذرزسشصضطظعغفقكلمنهوي]/g, "");
const ayahs = new Map<string, number>(); const text = new Map<string, string>();
index.words.forEach((w: any, i: number) => { const k = `${w.surah}:${w.ayah}`; text.set(k, (text.get(k) ?? "") + index.wordText[i]); });
for (const [k, t] of text) { const [s, a] = k.split(":").map(Number); const q = `${s} ${bare(t)}`; if (!ayahs.has(q)) ayahs.set(q, a); }
const rows = JSON.parse(readFileSync(`${WORK}/real.json`, "utf8")), clips: any[] = []; let lost = 0; const who = new Map<string, number>();
for (const x of rows) { const s = SURAH[x.name], a = s && ayahs.get(`${s} ${bare(x.text)}`); if (!a) { if (s) { lost++; if (lost < 6 && part === 0) console.log("no ayah for", x.name, bare(x.text)); } continue; }
  if (!who.has(x.who)) who.set(x.who, who.size); clips.push({ id: `real:${x.n}`, r: who.get(x.who), s, a, n: x.n, label: x.label, judges: x.judges }); }
if (part === 0) console.log("clips", clips.length, "people", who.size, "no ayah found", lost);
await recite(`real-${part}`, clips.filter((_, i) => i % of === part), (c: any) => { const b = readFileSync(`${WORK}/real/${c.n}.s16`), v = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1))); return Float32Array.from(v, (q) => q / 32768); }, ["plain"]);
process.exit(0);
