/*
  How well the recitation checker hears a wrong letter (docs/tilawa-v5.md).

    npx tsx scripts/recite-bench/bench.mts <work folder> <seed> <surahs> [swaps per reciter and kind] [clean ayahs per reciter]

  Cuts a word out of a reciter's ayah and puts in the same reciter saying a
  real Quran word one letter different (wrong), or the same word from another
  ayah (control), then recites the result to the checker the app runs: the
  same listener, the same verifier, the same src/recite/letters.ts. Whole
  ayahs as recorded are the clean set.

  The work folder has its own packages, which the app has no use for:
    npm i @tilawa/core@2.5.0 onnxruntime-node
  ROOM=20 (or 10) plays every clip as a phone in a room would hear it: quieter,
  with an echo and that many decibels between the voice and the noise.
  FILTER=atempo=1.5 (any ffmpeg audio filter) changes every clip first: faster,
  muffled, higher. TAG names the results file.
  Needs ffmpeg, and DURUS_APP_KEY in server/.env.local for the ayah timings.
  Recordings stay in the work folder: they are not ours to put in git.
*/
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { LETTER, nearWords, withLetters } from "../../src/recite/letters";

const [work, seedText, surahText, swapText = "8", cleanText = "10"] = process.argv.slice(2);
const load = (file: string) => import(pathToFileURL(resolve(work, "node_modules", file)).href);
const core = (await load("@tilawa/core/dist/index.js")) as typeof import("@tilawa/core");
const { createTilawa } = (await load("@tilawa/core/dist/node.js")) as typeof import("@tilawa/core/node");
const onnx = await load("onnxruntime-node/dist/index.js");
const ort = [onnx, onnx.default, onnx.default?.default].find((m) => m?.InferenceSession);
const SURAHS = surahText.split(",").map(Number);
const RECITERS = [7, 6, 9, 3, 10, 2];
const key = (/^DURUS_APP_KEY=(.*)$/m.exec(readFileSync("server/.env.local", "utf8"))?.[1] ?? "").trim().replace(/^"|"$/g, "");
for (const d of ["ch", "mp"]) mkdirSync(`${work}/${d}`, { recursive: true });

let seed = Number(seedText);
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

type Ayah = { key: string; words: { text: string }[]; audio: { url: string; segments: number[][] } };
async function chapter(r: number, n: number): Promise<{ ayahs: Ayah[] }> {
  const f = `${work}/ch/${r}-${n}.json`;
  for (let k = 0; !existsSync(f); k++) {
    const x = await fetch(`https://durus.space/api/v1/quran/chapter/${n}?translation=20&reciter=${r}`, { headers: { "x-durus-key": key } });
    if (x.ok) writeFileSync(f, await x.text());
    else if (k > 5) throw new Error(`chapter ${x.status}`);
    else await new Promise((go) => setTimeout(go, 3000));
  }
  return JSON.parse(readFileSync(f, "utf8"));
}
async function sound(r: number, a: Ayah): Promise<Float32Array> {
  const m = `${work}/mp/${r}_${a.key.replace(":", "_")}.mp3`;
  if (!existsSync(m)) writeFileSync(m, Buffer.from(await (await fetch(a.audio.url)).arrayBuffer()));
  const b = execFileSync("ffmpeg", ["-loglevel", "quiet", "-i", m, "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
  const pcm = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  /* A recording cut short would count as the checker's mistake. */
  const end = Math.max(...a.audio.segments.map((g) => g[3]));
  if (pcm.length < end * 16 - 8000) throw new Error(`${m} is damaged: ${pcm.length / 16} of ${end} ms`);
  return pcm;
}

const index = core.loadReferenceIndex(JSON.parse(readFileSync("node_modules/@tilawa/core/assets/ref-v3.json", "utf8")));
const place = new Map(index.words.map((w, i) => [`${w.surah}:${w.ayah}:${w.word}`, i]));
const sounds = (i: number) => index.phonemes.slice(index.words[i].start, index.words[i].end);

type Spot = { a: Ayah; i: number; word: string };
type Clip = { r: number; kind: "wrong" | "control" | "clean"; swap?: "wafa" | "letter" | "vowel"; from?: string; to?: string; key: string; word: number; words: number; pcm: Float32Array };
const clips: Clip[] = [];
for (const r of RECITERS) {
  const ayahs: Ayah[] = [];
  for (const n of SURAHS) ayahs.push(...(await chapter(r, n)).ayahs.filter((a) => a.audio?.segments?.length === a.words.length));
  const saying = new Map<string, Spot[]>();
  const all: Spot[] = [];
  for (const a of ayahs) {
    if (a.words.length > 30) continue;
    for (let i = 1; i < a.words.length - 1; i++) {
      const at = place.get(`${a.key}:${i + 1}`);
      if (at === undefined) continue;
      const spot = { a, i, word: sounds(at) };
      all.push(spot);
      saying.set(spot.word, [...(saying.get(spot.word) ?? []), spot]);
    }
  }
  const cut = (d: Spot) => {
    const g = d.a.audio.segments.find((s) => s[1] === d.i + 1)!;
    return [(g[2] * 16) | 0, (g[3] * 16) | 0];
  };
  const loud = (z: Float32Array) => Math.sqrt(z.reduce((s, q) => s + q * q, 0) / z.length) || 1e-6;
  const splice = async (t: Spot, d: Spot) => {
    const A = await sound(r, t.a);
    const [f, e] = cut(t);
    const [g, h] = cut(d);
    const mid = (await sound(r, d.a)).slice(g, h);
    const k = Math.min(2, Math.max(0.5, loud(A.subarray(f, e)) / loud(mid)));
    const out = new Float32Array(f + mid.length + A.length - e);
    out.set(A.subarray(0, f));
    for (let i = 0; i < mid.length; i++) out[f + i] = mid[i] * k;
    out.set(A.subarray(e), f + mid.length);
    /* 10 ms of crossfade at each join. */
    for (let i = 0; i < 160; i++) {
      const q = i / 160;
      if (f + i < A.length) out[f + i] = out[f + i] * q + (A[f + i] ?? 0) * (1 - q);
      const p = f + mid.length - 160 + i;
      if (p > 0) out[p] = out[p] * (1 - q) + (A[e - 160 + i] ?? 0) * q;
    }
    return out;
  };
  const made = { wafa: 0, letter: 0, vowel: 0 };
  for (const t of shuffle(all)) {
    if (made.vowel >= Number(swapText)) break;
    const said = [...t.word].flatMap((c, i) => ("aiu".includes(c) ? [..."aiu"].filter((v) => v !== c).map((v) => t.word.slice(0, i) + v + t.word.slice(i + 1)) : [])).filter((w) => saying.has(w));
    const same = saying.get(t.word)!.filter((d) => d !== t);
    if (said.length === 0 || same.length === 0) continue;
    made.vowel++;
    const to = shuffle(said)[0];
    const base = { r, swap: "vowel", from: t.word, to, key: t.a.key, word: t.i + 1, words: t.a.words.length } as const;
    clips.push({ ...base, kind: "wrong", pcm: await splice(t, shuffle(saying.get(to)!)[0]) }, { ...base, kind: "control", pcm: await splice(t, shuffle(same)[0]) });
  }
  for (const t of shuffle(all)) {
    const others = nearWords(index, t.word).filter((o) => saying.has(o.said));
    const same = saying.get(t.word)!.filter((d) => d !== t);
    if (others.length === 0 || same.length === 0) continue;
    const o = shuffle(others)[0];
    const at = [...t.word].findIndex((c, i) => c !== o.said[i]);
    const swap = at === 0 && "وف".includes(t.word[0]) && "وف".includes(o.letter) ? "wafa" : "letter";
    if (made[swap] >= Number(swapText)) continue;
    made[swap]++;
    const base = { r, swap, from: t.word[at], to: o.letter, key: t.a.key, word: t.i + 1, words: t.a.words.length } as const;
    clips.push({ ...base, kind: "wrong", pcm: await splice(t, shuffle(saying.get(o.said)!)[0]) }, { ...base, kind: "control", pcm: await splice(t, shuffle(same)[0]) });
  }
  for (const a of shuffle(ayahs.filter((x) => x.words.length > 3)).slice(0, Number(cleanText))) clips.push({ r, kind: "clean", key: a.key, word: 0, words: a.words.length, pcm: await sound(r, a) });
}
console.log(`${clips.length} clips, ${clips.reduce((n, c) => n + (c.kind === "clean" ? c.words : 0), 0)} clean words`);

/* A phone held at reading distance, roughly: the voice with the echo of a small room, hiss and hum under it, and a third as loud. */
const ROOM = process.env.ROOM ? Number(process.env.ROOM) : null;
function inRoom(pcm: Float32Array): Float32Array {
  if (ROOM === null) return pcm;
  const out = new Float32Array(pcm.length);
  /* Sixty early and late reflections over 0.35 s, dying away. */
  const taps = Array.from({ length: 60 }, () => {
    const ms = 4 + random() * 350;
    return { at: Math.round(ms * 16), k: (random() < 0.5 ? -1 : 1) * 0.16 * 10 ** (-ms / 130) };
  });
  for (let i = 0; i < pcm.length; i++) {
    let v = pcm[i];
    for (const t of taps) if (i >= t.at) v += pcm[i - t.at] * t.k;
    out[i] = v;
  }
  const level = Math.sqrt(out.reduce((n, q) => n + q * q, 0) / out.length);
  /* Half white, half low rumble. */
  const noise = new Float32Array(pcm.length);
  let low = 0;
  for (let i = 0; i < noise.length; i++) {
    const w = random() + random() + random() - 1.5;
    low = low * 0.97 + w * 0.24;
    noise[i] = w * 0.7 + low * 0.7;
  }
  const hiss = Math.sqrt(noise.reduce((n, q) => n + q * q, 0) / noise.length);
  const k = (level / hiss) * 10 ** (-ROOM / 20);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] + noise[i] * k) * 0.33;
  return out;
}

function filtered(pcm: Float32Array): Float32Array {
  if (!process.env.FILTER) return pcm;
  const b = execFileSync("ffmpeg", ["-loglevel", "quiet", "-f", "f32le", "-ar", "16000", "-ac", "1", "-i", "-", "-af", process.env.FILTER, "-ar", "16000", "-f", "f32le", "-"], { input: Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength), maxBuffer: 1 << 28 });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}

const spec = core.MODEL_REGISTRY.verifier!;
const session = await ort.InferenceSession.create(`${homedir()}/.cache/tilawa/${spec.id}@${spec.version}/${spec.file}`, { logSeverityLevel: 3 });
let lookMs = 0;
let looks = 0;
let scores: [string, number, string, string, number, number][] = [];
const verifier = withLetters(core.createWordVerifier, spec, {
  name: "onnxruntime-node",
  async run(feeds) {
    const input: Record<string, unknown> = {};
    for (const [k, t] of Object.entries(feeds)) input[k] = new ort.Tensor(t.type, t.data, t.dims);
    return session.run(input);
  },
  release: async () => undefined,
});
const timed = { ...verifier, verifyWord: async (...a: Parameters<typeof verifier.verifyWord>) => {
  const t = performance.now();
  const out = await verifier.verifyWord(...a);
  for (const f of out) {
    const j = f.judgment as unknown as { errorClass: string; score: number; expected: string; observed: string; confidence: number };
    scores.push([j.errorClass, index.words[f.wi].word, j.expected, j.observed, +j.score.toFixed(1), +j.confidence.toFixed(2)]);
  }
  lookMs += performance.now() - t;
  looks++;
  return out;
} };
const tilawa = await createTilawa({ tier: "lite", telemetry: false, wordVerifier: timed });

const out: object[] = [];
for (const c of clips) {
  const [surah, ayah] = c.key.split(":").map(Number);
  const s = tilawa.startMemorization({ surah, fromAyah: ayah, toAyah: ayah }, { confirm: { after: "next-word" }, pronunciation: { classes: ["short_vowel", LETTER as "short_vowel"] } });
  scores = [];
  const pcm = inRoom(filtered(c.pcm));
  for (let i = 0; i < pcm.length; i += 1600) await s.pushAudio(pcm.subarray(i, i + 1600), 16000);
  await s.pushAudio(new Float32Array(16000), 16000);
  await s.end();
  const notes = s.mistakes().filter((m) => m.state === "confirmed").map((m) => [m.errorClass as string, m.location.word, m.expected, m.observed, m.confidence]);
  out.push({ ...c, pcm: undefined, notes, scores });
}
writeFileSync(`${work}/bench-${seedText}${ROOM === null ? "" : `-room${ROOM}`}${process.env.TAG ? `-${process.env.TAG}` : ""}.json`, JSON.stringify(out));

type Row = Clip & { notes: [string, number, string, string][] };
const rows = out as Row[];
for (const swap of ["wafa", "letter", "vowel"] as const) {
  const of = (kind: string) => rows.filter((c) => c.kind === kind && c.swap === swap);
  const any = (kind: string, cls?: string) => of(kind).filter((c) => c.notes.some((n) => n[1] === c.word && (!cls || n[0] === cls))).length;
  console.log(`${swap}: heard by the letter check ${any("wrong", LETTER)}, marked at all ${any("wrong")}, of ${of("wrong").length}; control ${any("control", LETTER)} and ${any("control")} of ${of("control").length}`);
}
const clean = rows.filter((c) => c.kind === "clean");
const wrongly = clean.flatMap((c) => c.notes.map((n) => `${c.r} ${c.key} ${n[0]} word ${n[1]} ${n[2]} ${n[3]}`));
console.log(`clean: ${wrongly.filter((x) => x.includes(` ${LETTER} `)).length} letter notes, ${wrongly.length} in all, in ${clean.reduce((n, c) => n + c.words, 0)} words`);
wrongly.forEach((x) => console.log("  " + x));
console.log(`${(lookMs / looks).toFixed(1)} ms a word on this computer`);
process.exit(0);
