/*
  Does the dhikr counter (src/recite/dhikr.ts) count right? Real voices, a known
  number of times. Runs on a GitHub machine (dhikr-count.yml, branch
  dhikr-bench); recordings stay on it and go with it, only counts are printed.
*/
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import * as onnx from "onnxruntime-node";
import { MODEL_REGISTRY } from "@tilawa/core";
import { ADHKAR, pick } from "../../src/barakah/adhkar.ts";
import { closing, listenFor, PHRASES, TOKENS, VOCAB } from "../../src/recite/dhikr.ts";
import { Fbank, MELS } from "../../src/recite/fbank.ts";
const ort: any = (onnx as any).InferenceSession ? onnx : (onnx as any).default;
const part = process.argv[2];
mkdirSync("work", { recursive: true });
const tier: any = MODEL_REGISTRY.tiers.find((t: any) => t.tier === "lite"), m = tier.manifest;
const get = async (u: string, f: string) => { if (existsSync(f)) return; for (let k = 0; ; k++) { try { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status}`); writeFileSync(f, Buffer.from(await r.arrayBuffer())); return; } catch (e) { if (k > 4) throw new Error(`${u} ${e}`); await new Promise((g) => setTimeout(g, 1000 * (k + 1))); } } };
/* Tilawa's own address no longer has it (31 Dec 2026): the first copy src/recite/model.ts falls back to, checked the same way. */
const COPY = readFileSync("src/recite/model.ts", "utf8").split(tier.sha256)[1].match(/https:[^"]+/)![0];
await get(COPY, "work/model.onnx");
if (createHash("sha256").update(readFileSync("work/model.onnx")).digest("hex") !== tier.sha256) throw new Error("not the same model");
const ses = await ort.InferenceSession.create("work/model.onnx", { intraOpNumThreads: 2 });
const RATE = 16000;
const ff = (f: string, af = "anull") => { const b = execFileSync("ffmpeg", ["-loglevel", "error", "-i", f, "-af", af, "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 1 << 29 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); };
const af = (x: Float32Array, a: string) => { const b = execFileSync("ffmpeg", ["-loglevel", "error", "-f", "f32le", "-ar", "16000", "-ac", "1", "-i", "-", "-af", a, "-f", "f32le", "-ar", "16000", "-"], { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength), maxBuffer: 1 << 29 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); };
const trim = (x: Float32Array) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); let a = 0, b = x.length; while (a < b && Math.abs(x[a]) < p * 0.04) a++; while (b > a && Math.abs(x[b - 1]) < p * 0.04) b--; return x.slice(Math.max(0, a - 300), Math.min(x.length, b + 300)); };
let seed = 5; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const times = (x: Float32Array, n: number, gap: [number, number]) => { const ps: Float32Array[] = [new Float32Array(RATE / 2)]; for (let i = 0; i < n; i++) { ps.push(x, new Float32Array(Math.round((gap[0] + R() * (gap[1] - gap[0])) * RATE))); } ps.push(new Float32Array(RATE)); const o = new Float32Array(ps.reduce((a, b) => a + b.length, 0)); let k = 0; for (const p of ps) { o.set(p, k); k += p.length; } for (let i = 0; i < o.length; i++) o[i] += (R() - 0.5) * 0.004; return o; };
async function hear(x: Float32Array): Promise<Float32Array[]> {
  let st: any = Object.fromEntries(m.states.map((s: any) => { const n = s.shape.reduce((a: number, b: number) => a * b, 1); return [s.name, new ort.Tensor(s.dtype, s.dtype === "int64" ? new BigInt64Array(n) : new Float32Array(n), s.shape)]; }));
  const rows = new Fbank().push(x), out: Float32Array[] = [];
  for (let a = 0; a + m.window <= rows.length; a += m.shift) { const f = new Float32Array(m.window * MELS); for (let i = 0; i < m.window; i++) f.set(rows[a + i], i * MELS); const r = await ses.run({ x: new ort.Tensor("float32", f, [1, m.window, MELS]), ...st }); st = Object.fromEntries(m.states.map((s: any) => [s.name, r[`new_${s.name}`]])); const lp = r.log_probs.data as Float32Array; for (let t = 0; t < lp.length / VOCAB; t++) out.push(lp.slice(t * VOCAB, (t + 1) * VOCAB)); }
  return out;
}
const greedy = (lp: Float32Array[]) => { let o = "", p = 0; for (const r of lp) { let b = 0; for (let j = 1; j < VOCAB; j++) if (r[j] > r[b]) b = j; if (b && b !== p) o += TOKENS[b - 1]; p = b; } return o; };
/* Looseness, and looseness while a phrase is being repeated. The app: 0.7 and 1; for the adhkar, 0.85. */
const LOOSES: [number, number][] = [[0.7, 0.7], [0.7, 0.85], [0.7, 1], [0.7, 1.1], [0.85, 0.85], [1, 1]];
type Lines = { id: string; sounds: string[] }[];
const count = (lp: Float32Array[], lines: Lines, [loose, warm]: [number, number]) => { const l = listenFor(lines, loose, warm), n: Record<string, number> = {}; for (const r of lp) for (const id of l.push(r)) n[id] = (n[id] ?? 0) + 1; return n; };
const phrases: Lines = PHRASES;
const say = (o: object) => console.log("@@" + JSON.stringify(o));
/* Runs of `n` at a few speeds and gaps: how many were heard, at each looseness; `extra` is anything else counted. */
async function runs(kind: string, who: string, id: string, x: Float32Array, lines: Lines, n = 33, speeds = [1, 1.4, 1.8]) {
  for (const sp of speeds) for (const gap of [[0.02, 0.08], [0.15, 0.6]] as [number, number][]) {
    const lp = await hear(times(sp === 1 ? x : af(x, `atempo=${sp}`), n, gap)); const got = LOOSES.map((l) => { const c = count(lp, lines, l); const mine = c[id] ?? 0; return [mine, Object.values(c).reduce((a, b) => a + b, 0) - mine]; });
    say({ kind, who, id, sp, gap: gap[1], s: +(x.length / RATE / sp).toFixed(1), n, got, one: greedy(lp.slice(0, 110)).slice(0, 60) });
  }
}
const HISN: Record<string, number> = { kursi: 75, quls: 76, mulk: 77, bika: 78, sayyid: 79, ushhiduk: 80, nima: 81, afini: 82, hasbi: 83, afw: 84, alim: 85, bismillah: 86, radit: 87, hayy: 88, rabbil: 89, fitrah: 90, subhan100: 91, tahlil10: 92, adada: 94, ilm: 95, istighfar: 96, kalimat: 97, salawat: 98 };
const lineOf = (d: any) => (d.arabic ? closing(pick(d.arabic, "morning")) : closing(d.id === "kursi" ? "وَلَا يَؤُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ" : "فِي صُدُورِ النَّاسِ مِنَ الْجِنَّةِ وَالنَّاسِ"));
if (part === "adhkar") {
  /* Each dhikr as recorded, once: its closing is heard, and no other dhikr's. */
  const all = ADHKAR.filter((d) => HISN[d.id]).map((d) => ({ id: d.id, sounds: [lineOf(d)] }));
  for (const d of ADHKAR) { if (!HISN[d.id]) continue; const f = `work/h${HISN[d.id]}.mp3`; await get(`https://www.hisnmuslim.com/audio/ar/${HISN[d.id]}.mp3`, f); const x = trim(ff(f)); const lp = await hear(times(x, 1, [0.5, 0.5]));
    say({ kind: "once", id: d.id, s: +(x.length / RATE).toFixed(1), line: lineOf(d), got: LOOSES.map((l) => { const c = count(lp, all, l); return [c[d.id] ?? 0, Object.keys(c).filter((k) => k !== d.id).join(",")]; }), heard: greedy(lp).slice(-90) });
    if (d.repeat > 1 && x.length < RATE * 25) await runs("closing", "hisn", d.id, x, [{ id: d.id, sounds: [lineOf(d)] }], 10, [1, 1.5]);
  }
}
if (part === "phrases") {
  /* The short phrases, cut from recitations by their word timings: many real voices, slow by nature so also sped up. */
  const ref = JSON.parse(readFileSync("node_modules/@tilawa/core/assets/ref-v3.json", "utf8")).ayahs; const bare = (s: string) => s.replace(/[أإآٱ]/g, "ا").replace(/[^\u0621-\u063a\u0641-\u064a]/g, "");
  const at: [string, number, number, string[]][] = [["hamd", 1, 2, ["الحمد", "لله"]], ["tahlil", 37, 35, ["لا", "اله", "الا", "الله"]], ["tahlil", 47, 19, ["لا", "اله", "الا", "الله"]], ["takbir", 29, 45, ["الله", "اكبر"]], ["takbir", 9, 72, ["الله", "اكبر"]], ["subhan", 59, 23, ["سبحن", "الله"]], ["subhan", 52, 43, ["سبحن", "الله"]], ["hamd", 39, 75, ["الحمد", "لله"]]];
  const only = Number(process.argv[3]), of = Number(process.argv[4]);
  for (let r = 1; r <= 12; r++) { if (r % of !== only) continue; for (const [id, s, a, w] of at) { try {
    const words = ref.find((x: any) => x.s === s && x.a === a).w.map(bare); const k = words.findIndex((_: string, i: number) => w.every((v, j) => words[i + j] === v || (j === 0 && words[i + j] === `و${v}`))); if (k < 0) { console.log("no words", id, s, a, words.join(" ")); continue; }
    const j: any = await (await fetch(`https://api.quran.com/api/v4/recitations/${r}/by_ayah/${s}:${a}?fields=segments`)).json(); const f = j.audio_files[0]; const u = f.url.startsWith("//") ? `https:${f.url}` : `https://verses.quran.com/${f.url}`; const seg = new Map((f.segments ?? []).map((q: any) => { const [, w1, b, e] = q.map(Number); return [w1, [b, e]]; })); const b: any = seg.get(k + 1), e: any = seg.get(k + w.length); if (!b || !e) { console.log("no timing", r, s, a); continue; }
    await get(u, `work/${r}_${s}_${a}.mp3`); const x = trim(ff(`work/${r}_${s}_${a}.mp3`).slice((b[0] / 1000) * RATE, (e[1] / 1000) * RATE)); if (x.length < RATE * 0.4) continue;
    await runs("phrase", `r${r}`, id, x, phrases, 33, x.length > RATE * 2.2 ? [1.3, 2] : [1, 1.5]);
  } catch (e) { console.log("skip", r, s, a, String(e).slice(0, 90)); } } }
}
if (part === "real") {
  /* People really repeating, no cutting; and things that are not dhikr, where anything counted is wrong. */
  for (const [who, u, cut] of [["istighfar", "https://archive.org/download/ASTAGHFIRULLAHALADZIMWAATUBUILAIH/ASTAGHFIRULLAH%20AL%27ADZIM%20WAATUBU%20ILAIH.mp3", 62], ["tasbih", "https://archive.org/download/TasbihtheSeedlingsOfParadise/TasbihtheSeedlingsOfParadise.mp3", 255], ["poors", "https://archive.org/download/DhikrForPoors/Dhikr%20for%20Poors.mp3", 125]] as const) {
    try { await get(u, `work/${who}.mp3`); const lp = await hear(ff(`work/${who}.mp3`).slice(0, cut * RATE)); say({ kind: "real", who, got: LOOSES.map((l) => count(lp, phrases, l)), heard: greedy(lp).slice(0, 2600) }); } catch (e) { console.log("skip", who, String(e).slice(0, 90)); }
  }
  for (const [who, u] of [["talk", "https://archive.org/download/art_of_war_librivox/art_of_war_03-04_sun_tzu_64kb.mp3"], ["talk2", "https://archive.org/download/art_of_war_librivox/art_of_war_01-02_sun_tzu_64kb.mp3"], ["quran", "https://verses.quran.com/Alafasy/mp3/002282.mp3"], ["quran2", "https://verses.quran.com/Alafasy/mp3/004012.mp3"]] as const) {
    try { await get(u, `work/${who}.mp3`); const x = ff(`work/${who}.mp3`).slice(0, 300 * RATE); const lp = await hear(x); say({ kind: "none", who, s: Math.round(x.length / RATE), got: LOOSES.map((l) => count(lp, phrases, l)) }); } catch (e) { console.log("skip", who, String(e).slice(0, 90)); }
  }
  const noise = new Float32Array(120 * RATE); let low = 0; for (let i = 0; i < noise.length; i++) { low = low * 0.97 + (R() - 0.5) * 0.1; noise[i] = low + (R() - 0.5) * 0.05; } say({ kind: "none", who: "noise", s: 120, got: LOOSES.map(() => 0), any: count(await hear(noise), phrases, [1, 1]) });
}
if (part === "people") {
  /* People really saying them, whole recordings. The first says what the right answer is: 33, 33 and 34. For the rest the decode is printed to be counted by eye.
     (The takbir clips cut from the Quran are "Allahi akbar", 29:45 and 9:72, not the phrase: they do not test it.) */
  const base = "https://archive.org/download/";
  const all: [string, string, number, number][] = [
    ["tasbih33", "allahu-akbar-one-hour-zikr-mohammad-shariq-ultimate-zikr-series/*442", 0, 450],
    ["eid2", "TakbiratAlAid/takbirat-alaid.mp3", 0, 84], ["eid3", "Takbirat_201310/takbirat.mp3", 0, 121],
    ["eid4", "takbirat_al_iid/1.mp3", 0, 138], ["eid5", "takbirat_al_iid/2.mp3", 0, 85], ["eid6", "eid-takbir-2021-mostafa-abo-rawash-mp-3-160-k/*3615", 0, 150],
    /* The adhan: "Allahu akbar" 6 times, "la ilaha illa Allah" 3, long and in many voices. */
    ...["TvQuran.com__Athan/TvQuran.com__01.athan.mp3", "TvQuran.com__Athan/TvQuran.com__05.athan.mp3", "athan_sound/_m_boasad.mp3", "athan_sound/abdelrahman_khaghky.mp3", "athan_sound/abo_enen_shaesh.mp3", "adhan_202303/ahmad-alhadaad.mp3", "adhan_202303/ahmad-alkurdi.mp3", "ChildGivingAzan/Adzan%20-%20Muhammad%20Thoha%20Al%20Junayd.mp3"].map((p, i): [string, string, number, number] => [`adhan${i + 1}`, p, 0, 250]),
  ];
  const only = Number(process.argv[3]), of = Number(process.argv[4]);
  for (const [i, [who, path, from, to]] of all.entries()) {
    if (i % of !== only) continue;
    try {
      let u = base + path;
      if (path.includes("*")) { const [item, len] = path.split("/*"); const d: any = await (await fetch(`https://archive.org/metadata/${item}`)).json(); const x = d.files.find((q: any) => q.name.endsWith(".mp3") && Math.floor(Number(q.length)) === Number(len)); u = `${base}${item}/${encodeURIComponent(x.name)}`; }
      await get(u, `work/${who}.mp3`);
      const x = ff(`work/${who}.mp3`).slice(from * RATE, to * RATE);
      for (const sp of [1, 1.4]) {
        const lp = await hear(sp === 1 ? x : af(x, `atempo=${sp}`));
        const at: string[] = []; const l = listenFor(phrases, 0.7, 1); lp.forEach((r, t) => { for (const id of l.push(r)) at.push(`${id[0]}${id[1]}${Math.round(t * 0.04)}`); });
        say({ kind: "people", who, sp, s: Math.round(x.length / RATE / sp), got: LOOSES.map((q) => count(lp, phrases, q)), at: at.join(" "), heard: sp === 1 ? greedy(lp) : "" });
      }
    } catch (e) { console.log("skip", who, String(e).slice(0, 120)); }
  }
}
process.exit(0);
