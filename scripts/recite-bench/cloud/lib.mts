/* The app's own engine (Tilawa 2.5.0 + src/recite/letters.ts), with the verifier's raw scores kept, so rules can be tried afterwards. */
import { execFileSync } from "node:child_process";
import { appendFileSync, closeSync, openSync, readFileSync, readdirSync, writeFileSync, writeSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";
export const V5 = import.meta.dirname.replaceAll("\\", "/");
export const WORK = process.env.WORK!.replaceAll("\\", "/");
export const REPO = process.env.REPO!.replaceAll("\\", "/");
const load = (f: string) => import(pathToFileURL(f).href);
export const core: any = await load(`${V5}/node_modules/@tilawa/core/dist/index.js`);
const { createTilawa }: any = await load(`${V5}/node_modules/@tilawa/core/dist/node.js`);
const onnx: any = await load(`${V5}/node_modules/onnxruntime-node/dist/index.js`);
const ort = [onnx, onnx.default, onnx.default?.default].find((m) => m?.InferenceSession);
const { LENGTH, LETTER, withLetters, widened = (s: any) => s }: any = await (process.env.LETTERS ? import(process.env.LETTERS) : load(`${REPO}/src/recite/letters.ts`));
export const index: any = core.loadReferenceIndex(JSON.parse(readFileSync(`${V5}/node_modules/@tilawa/core/assets/ref-v3.json`, "utf8")));
export const place = new Map<string, number>(index.words.map((w: any, i: number) => [`${w.surah}:${w.ayah}:${w.word}`, i]));
export const sounds = (i: number): string => index.phonemes.slice(index.words[i].start, index.words[i].end);
const nWords = new Map<string, number>(); for (const w of index.words) nWords.set(`${w.surah}:${w.ayah}`, w.word);
export type Ayah = { r: number; s: number; a: number; n: number; seg: Map<number, [number, number]>; full: boolean };
const PCM = `${WORK}/pcm`;
const chs = new Map<string, Ayah[]>();
export function chapter(r: number, s: number): Ayah[] {
  const k = `${r}-${s}`; if (chs.has(k)) return chs.get(k)!;
  const f = `${WORK}/ch/${k}.json`; if (!existsSync(f)) return [];
  const out = JSON.parse(readFileSync(f, "utf8")).map((x: any) => { const [s2, a] = x.verse_key.split(":").map(Number); const seg = new Map(); let bad = false; for (const q of x.segments ?? []) { const [w0, w1, b, e] = q.map(Number); if (w1 !== w0 + 1 || seg.has(w1) || !(e > b)) bad = true; else seg.set(w1, [b, e]); } const n = nWords.get(`${s2}:${a}`) ?? 0; return { r, s: s2, a, n, seg, full: !bad && seg.size === n }; });
  chs.set(k, out); return out;
}
export const have = (existsSync(PCM) ? readdirSync(PCM) : []).filter((f) => /^\d+_\d+_\d+\.s16$/.test(f)).map((f) => f.slice(0, -4).split("_").map(Number) as [number, number, number]);
export function pcm(r: number, s: number, a: number): Float32Array { const b = readFileSync(`${PCM}/${r}_${s}_${a}.s16`); const v = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1))); const o = new Float32Array(v.length); for (let i = 0; i < v.length; i++) o[i] = v[i] / 32768; return o; }
export function rng(seed: number) { let s = seed; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
export function shuffle<T>(a: readonly T[], r: () => number): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

/* Voices. "phone": a room's echo and noise 15 dB under the voice, then a small microphone's band. Imitations, not real people. */
const FILTER: Record<string, string> = { high: "asetrate=16000*1.22,aresample=16000,atempo=0.82", fast: "atempo=1.5", dull: "lowpass=f=1800" };
export function voice(x: Float32Array, v: string, id: string): Float32Array {
  if (v === "plain") return x;
  if (v === "phone") {
    let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 2147483647; const r = rng(h);
    const o = Float32Array.from(x); for (let k = 0; k < 40; k++) { const ms = 4 + r() * 300, d = Math.round(ms * 16), g = (r() < 0.5 ? -1 : 1) * 0.14 * 10 ** (-ms / 130); for (let i = d; i < x.length; i++) o[i] += x[i - d] * g; }
    const lv = (z: Float32Array) => { let s = 0; for (const q of z) s += q * q; return Math.sqrt(s / z.length) || 1e-6; };
    const nz = new Float32Array(x.length); let low = 0; for (let i = 0; i < nz.length; i++) { const w = r() + r() + r() - 1.5; low = low * 0.97 + w * 0.24; nz[i] = w * 0.7 + low * 0.7; }
    const k = (lv(o) / lv(nz)) * 10 ** (-15 / 20); for (let i = 0; i < o.length; i++) o[i] = (o[i] + nz[i] * k) * 0.4;
    return ff(o, "highpass=f=200,lowpass=f=4500");
  }
  return ff(x, FILTER[v]);
}
function ff(x: Float32Array, af: string) { const b = execFileSync("ffmpeg", ["-loglevel", "error", "-f", "f32le", "-ar", "16000", "-ac", "1", "-i", "-", "-af", af, "-ar", "16000", "-f", "f32le", "-"], { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength), maxBuffer: 1 << 28 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }

/* The ayah before, then this one, the gap between them cut to 0.2 s. */
export const before = (c: any) => existsSync(`${PCM}/${c.r}_${c.s}_${c.a - 1}.s16`);
export function pair(c: any, x: Float32Array): Float32Array {
  const trim = (z: Float32Array, end: boolean) => { let m = 0; for (const q of z) m = Math.max(m, Math.abs(q)); const n = z.length; let i = 0; while (i < n && Math.abs(z[end ? n - 1 - i : i]) < m * 0.04) i++; i = Math.max(0, i - 1600); return end ? z.slice(0, n - i) : z.slice(i); };
  const [a, b] = [trim(pcm(c.r, c.s, c.a - 1), true), trim(x, false)], o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o;
}
export type Row = Record<string, unknown> & { id: string; s: number; a: number };
/* Recites each clip to the app's checker. <tag>.jsonl: one line a clip, with what the app marked and every word it looked at; <tag>.bin: that word's scores, int16 of ln p * 256, 38 a frame, and the shadda head as a 39th. */
export async function recite(tag: string, clips: Row[], make: (c: Row) => Float32Array, voices: string[]) {
  const spec = core.MODEL_REGISTRY.verifier!;
  const ses = await ort.InferenceSession.create(`${homedir()}/.cache/tilawa/${spec.id}@${spec.version}/${spec.file}`, { logSeverityLevel: 3, intraOpNumThreads: 1 });
  const bin = openSync(`${WORK}/out/${tag}.bin`, "w"); let off = 0; writeFileSync(`${WORK}/out/${tag}.jsonl`, "");
  let last: any = null, fed: any = null, fedAt = 0; const fb = process.env.FEEDS ? openSync(`${WORK}/out/${tag}.fb`, "w") : 0;
  const v = withLetters(core.createWordVerifier, spec, { name: "node", async run(f: any) { const i: any = {}; for (const [k, t] of Object.entries<any>(f)) i[k] = new ort.Tensor(t.type, t.data, t.dims); fed = f.fbank; return (last = await ses.run(i)); }, release: async () => undefined });
  let sites: any[] = [];
  const w = { ...v, verifyWord: async (site: any, slice: any, total: number, ix: any, cfg: any) => {
    last = null; const out = await v.verifyWord(site, slice, total, ix, cfg);
    if (last) { site = widened(site, ix); const lp = last.log_probs.data, g = last.gem_logits?.data, n = Number(last.lengths_20ms.data[0]); const q = new Int16Array(n * 39); for (let t = 0; t < n; t++) { for (let j = 0; j < 38; j++) q[t * 39 + j] = Math.max(-32768, Math.round(lp[t * 38 + j] * 256)); q[t * 39 + 38] = g ? Math.max(-32768, Math.min(32767, Math.round((g[t * 2 + 1] - g[t * 2]) * 256))) : 0; }
      writeSync(bin, Buffer.from(q.buffer)); sites.push([site.wi, site.prevWi, site.nextWi, +site.confidence.toFixed(3), site.boundary.pausedAfter ? 1 : 0, site.boundary.pausedBefore ? 1 : 0, site.cropStartFrame40, site.cropEndFrame40, n, off, out.map((f: any) => [f.judgment.errorClass, f.judgment.state, +(f.judgment.score ?? 0).toFixed(1), f.judgment.observed]), fedAt, fed.dims[1]]); off += n;
      /* What the checker was given, for training: int16 of value * 2048, 80 a row of 10 ms. */
      if (fb) { const h = Int16Array.from(fed.data as Float32Array, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 2048)))); writeSync(fb, Buffer.from(h.buffer)); fedAt += fed.dims[1]; } }
    return out;
  } };
  const tilawa = await createTilawa({ tier: "lite", telemetry: false, wordVerifier: w, threads: 1 });
  const t0 = Date.now(); let k = 0;
  for (const c of clips) for (const vo of voices) {
    let x: Float32Array; try { x = voice(make(c), vo, c.id); } catch (e) { console.log("skip", c.id, String(e).slice(0, 80)); continue; }
    sites = [];
    const s = tilawa.startMemorization({ surah: c.s, fromAyah: c.pre ? c.a - 1 : c.a, toAyah: c.a }, { confirm: { after: "next-word" }, pronunciation: { classes: ["short_vowel", LETTER, ...(LENGTH ? [LENGTH] : [])] } });
    for (let i = 0; i < x.length; i += 1600) await s.pushAudio(x.subarray(i, i + 1600), 16000);
    await s.pushAudio(new Float32Array(16000), 16000); await s.end();
    const marks = s.mistakes().filter((m: any) => m.state === "confirmed").map((m: any) => [m.errorClass, m.location.word, m.expected, m.observed]);
    appendFileSync(`${WORK}/out/${tag}.jsonl`, JSON.stringify({ ...c, voice: vo, marks, sites }) + "\n");
    if (++k % 200 === 0) console.log(tag, k, Math.round((Date.now() - t0) / 1000) + "s");
  }
  closeSync(bin); console.log(tag, "done", k, Math.round((Date.now() - t0) / 1000) + "s");
}
