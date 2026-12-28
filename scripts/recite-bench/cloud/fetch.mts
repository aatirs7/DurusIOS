/* fetch.mts <reciter> <surahs> <ayahs>: public recordings and word timings into the work folder. Never kept: the folder goes with the machine. */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { WORK, chapter, core, rng, shuffle } from "./lib.mts";
const { createTilawa }: any = await import("@tilawa/core/node");
const [r, list, count] = process.argv.slice(2);
for (const d of ["pcm", "ch", "mp", "out"]) mkdirSync(`${WORK}/${d}`, { recursive: true });
async function get(url: string): Promise<Response> { for (let k = 0; ; k++) { try { const x = await fetch(url, { headers: { "user-agent": "recitation-bench/1" } }); if (x.ok) return x; if (k > 5) throw new Error(`${x.status} ${url}`); } catch (e) { if (k > 5) throw e; } await new Promise((g) => setTimeout(g, 1500 * (k + 1))); } }
const urls = new Map<string, string>(); const pool: [number, number][] = [];
for (const s of list.split(",").map(Number)) {
  const all: any[] = []; for (let p = 1; ; p++) { const d: any = await (await get(`https://api.quran.com/api/v4/recitations/${r}/by_chapter/${s}?fields=segments&per_page=50&page=${p}`)).json(); all.push(...d.audio_files); if (!d.pagination?.next_page) break; }
  writeFileSync(`${WORK}/ch/${r}-${s}.json`, JSON.stringify(all));
  for (const x of all) urls.set(x.verse_key, x.url.startsWith("//") ? `https:${x.url}` : `https://verses.quran.com/${x.url}`);
  for (const y of chapter(Number(r), s)) if (y.n > 2 && y.n <= Number(process.env.MAXN ?? 30)) pool.push([s, y.a]);
}
const some = shuffle(pool, rng(Number(process.env.SEED ?? 77))).slice(0, Number(count));
/* PAIRS: the ayah before as well, for reciting two in a row. */
const pick = process.env.PAIRS ? [...new Map(some.flatMap(([s, a]) => [[s, a], ...(pool.some((p) => p[0] === s && p[1] === a - 1) ? [[s, a - 1]] : [])] as [number, number][]).map((p) => [p.join(), p])).values()] : some; let done = 0;
await Promise.all([0, 1, 2, 3, 4, 5].map(async (w) => { for (let i = w; i < pick.length; i += 6) { const [s, a] = pick[i], n = `${r}_${s}_${a}`; try { writeFileSync(`${WORK}/mp/${n}.mp3`, Buffer.from(await (await get(urls.get(`${s}:${a}`)!)).arrayBuffer())); execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", `${WORK}/mp/${n}.mp3`, "-ar", "16000", "-ac", "1", "-f", "s16le", `${WORK}/pcm/${n}.s16`]); done++; } catch (e) { console.log("missed", n, String(e).slice(0, 100)); } } }));
/* Puts the listener and the word checker in the cache once, before four copies start. */
await createTilawa({ tier: "lite", telemetry: false, threads: 1 });
console.log("fetched", done, "of", pick.length, "from", pool.length, "model set", core.MODEL_REGISTRY.verifier.id);
process.exit(0);
