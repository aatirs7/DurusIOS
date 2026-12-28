/* Mistakes made from the reciter's own voice: one sound cut out and another put in, taken from between the same two neighbours elsewhere in their recitation. Control: the same sound put in from elsewhere. */
import { existsSync, openSync, readFileSync, readSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { V5, WORK, before, index, pair, pcm, recite, rng, shuffle, sounds, voice } from "./lib.mts";
const [tag, set, part, of, each] = process.argv.slice(2);
const { ctcViterbiAlign20ms, confusionClass }: any = { ...(await import(pathToFileURL(`${V5}/node_modules/@tilawa/core/dist/runtime/word-verifier.js`).href)), ...(await import(pathToFileURL(`${V5}/node_modules/@tilawa/core/dist/engine/pronunciation.js`).href)) };
const TOK = "|ءبتثجحخدذرزسشصضطظعغفقكلمنهويںaiuAIU~"; const id = new Map([...TOK].map((c, i) => [c, i + 1]));
type Unit = { r: number; s: number; a: number; wi: number; ci: number; c: string; L: string; R: string; Lc: number; Rc: number; words: number };
const file = `${WORK}/out/${tag}-list.json`;
if (part === "make") {
  const units: Unit[] = [];
  for (const p of [0, 1, 2, 3]) {
    const fd = openSync(`${WORK}/out/${set}plain-${p}.bin`, "r");
    for (const line of readFileSync(`${WORK}/out/${set}plain-${p}.jsonl`, "utf8").split("\n").filter(Boolean)) {
      const c = JSON.parse(line); const seq: { c: string; wi: number; ci: number; b: number; e: number }[] = [];
      for (const [wi, pv, nx, conf, , , from, , n, off] of c.sites) {
        const [pr, me, ne] = [pv === null ? "" : sounds(pv), sounds(wi), nx === null ? "" : sounds(nx)];
        const buf = Buffer.alloc(n * 78); readSync(fd, buf, 0, n * 78, off * 78); const q = new Int16Array(buf.buffer, buf.byteOffset, n * 39);
        const lp = new Float32Array(n * 38); for (let t = 0; t < n; t++) for (let j = 0; j < 38; j++) lp[t * 38 + j] = q[t * 39 + j] / 256;
        const sp = ctcViterbiAlign20ms(lp, n, [...(pr + me + ne)].map((x) => id.get(x)!)); if (!sp || conf < 0.85) continue;
        const t0 = Math.max(0, from * 4 - 14) * 10; [...me].forEach((x, i) => { const [b, e] = sp[pr.length + i]; seq.push({ c: x, wi, ci: i, b: t0 + b * 20, e: t0 + e * 20 }); });
      }
      const words = new Set(seq.map((x) => x.wi)).size;
      /* The first sound of the ayah: everything from the start of the recording to the middle of the second sound. */
      if (process.env.ENDS && seq.length > 2 && index.words[seq[0].wi].word === 1 && seq[0].ci === 0 && seq[1].wi === seq[0].wi && seq[0].c !== "ں" && seq[0].c !== seq[1].c) {
        const [m, r] = seq; units.push({ r: c.r, s: c.s, a: c.a, wi: m.wi, ci: 0, c: m.c, L: "^", R: r.c, Lc: 10, Rc: (r.b + r.e) / 2, words });
      }
      for (let i = 1; i < seq.length - 1; i++) {
        const [l, m, r] = [seq[i - 1], seq[i], seq[i + 1]];
        if (m.wi - l.wi > 1 || r.wi - m.wi > 1 || l.wi > m.wi || r.wi < m.wi || m.b - l.e > 400 || r.b - m.e > 500 || l.c === m.c || r.c === m.c || m.c === "ں") continue;
        const [Lc, Rc] = [(l.b + l.e) / 2, (r.b + r.e) / 2]; if (Rc - Lc < 60) continue;
        units.push({ r: c.r, s: c.s, a: c.a, wi: m.wi, ci: m.ci, c: m.c, L: l.c, R: r.c, Lc, Rc, words });
      }
    }
  }
  const by = new Map<string, Unit[]>(); for (const u of units) { const k = `${u.r}${u.L}${u.R}`; (by.get(k) ?? by.set(k, []).get(k)!).push(u); }
  const all = new Set(index.words.map((_: any, i: number) => sounds(i))); const long: Record<string, string> = { a: "A", i: "I", u: "U", A: "a", I: "i", U: "u" };
  const kind = (t: Unit, d: string): string | null => {
    const w = sounds(t.wi), v = "aiu", V = "AIU"; if (w.length < 3) return null;
    if (long[t.c]) { if (d === long[t.c]) return v.includes(t.c) ? "short2long" : "long2short"; if (v.includes(t.c) && v.includes(d)) return t.ci === w.length - 1 ? "endvowel" : "vowel"; return null; }
    if (long[d] || V.includes(d) || d === "ں") return null;
    if (t.ci === 0 && "وف".includes(t.c) && "وف".includes(d)) return "wafa";
    return confusionClass(t.c, d) ? "close" : "far";
  };
  const made: Record<string, number> = {}; const list: any[] = []; const rnd = rng(Number(process.env.SEED ?? 77)); const N = Number(each); const used = new Set<string>();
  const kinds = ["wafa", "close", "far", "vowel", "endvowel", "long2short", "short2long"];
  /* ENDS: as many of each kind at each place in the ayah. */
  const lastWord = (i: number) => { const [a, b] = [index.words[i], index.words[i + 1]]; return !b || b.surah !== a.surah || b.ayah !== a.ayah; };
  const placeOf = (t: Unit) => (!process.env.ENDS ? "" : t.L === "^" ? "@open" : index.words[t.wi].word === 1 ? "@first" : lastWord(t.wi) ? "@last" : "@middle");
  for (const t of shuffle(units, rnd)) {
    const place = placeOf(t); if (!place && kinds.every((k) => (made[k] ?? 0) >= N)) break;
    const w = sounds(t.wi); if (t.words < 4 || t.words > 16) continue;
    const ds = shuffle(by.get(`${t.r}${t.L}${t.R}`)!.filter((d) => !(d.s === t.s && d.a === t.a)), rnd); const same = ds.find((d) => d.c === t.c); if (!same) continue;
    const seen: Record<string, Unit> = {}; for (const d of ds) { const q = d.c === t.c ? null : kind(t, d.c); if (q) seen[q + place] ??= d; }
    const k = Object.keys(seen).sort((x, y) => (made[x] ?? 0) - (made[y] ?? 0))[0]; if (!k || (made[k] ?? 0) >= N) continue;
    const d = seen[k]; const got = w.slice(0, t.ci) + d.c + w.slice(t.ci + 1); if ((index.isolatedWordForms?.[t.wi] ?? w) === got) continue;
    const key = `${t.r}:${t.wi}`; if (used.has(key)) continue; used.add(key);
    made[k] = (made[k] ?? 0) + 1; const vo = ["phone", "high", "fast", "dull"][made[k] % 4];
    const base = { r: t.r, s: t.s, a: t.a, wi: t.wi, ci: t.ci, kind: k.split("@")[0], place: place.slice(1), want: w, got, real: all.has(got), cut: [t.Lc, t.Rc], other: vo };
    list.push({ ...base, id: `${key}:${t.ci}:${d.c}`, wrong: true, from: [d.s, d.a, d.Lc, d.Rc] }, { ...base, id: `${key}:${t.ci}:=`, wrong: false, from: [same.s, same.a, same.Lc, same.Rc] });
  }
  writeFileSync(file, JSON.stringify(list)); console.log(units.length, "places", made, "real", list.filter((x) => x.wrong && x.real).length); process.exit(0);
}
const rms = (z: Float32Array) => { let s = 0; for (const q of z) s += q * q; return Math.sqrt(s / Math.max(1, z.length)) || 1e-6; };
export function build(c: any): Float32Array {
  const T = pcm(c.r, c.s, c.a), D = pcm(c.r, c.from[0], c.from[1]); const at = (ms: number) => Math.round(ms * 16), X = 128;
  const mid = D.slice(at(c.from[2]) - X, at(c.from[3]) + X), f = at(c.cut[0]), g = at(c.cut[1]);
  const k = Math.min(1.8, Math.max(0.55, rms(T.subarray(f, g)) / rms(mid))); for (let i = 0; i < mid.length; i++) mid[i] *= k;
  const o = new Float32Array(f + mid.length - 2 * X + T.length - g); o.set(T.subarray(0, f)); for (let i = 0; i < mid.length; i++) o[f - X + i] = 0;
  o.set(T.subarray(g), f + mid.length - 2 * X);
  for (let i = 0; i < mid.length; i++) { const p = f - X + i; const a = Math.min(1, (i + 0.5) / (2 * X)), b = Math.min(1, (mid.length - i - 0.5) / (2 * X)); let v = mid[i] * Math.min(a, b); if (i < 2 * X) v += (T[f - X + i] ?? 0) * (1 - a); if (i >= mid.length - 2 * X) v += (T[g - X + (i - (mid.length - 2 * X))] ?? 0) * (1 - b); o[p] = v; }
  return o;
}
const list = JSON.parse(readFileSync(file, "utf8")).filter((_: any, i: number) => (i >> 1) % Number(of) === Number(part));
/* The clip in the reciter's own voice, then in one changed voice. */
await recite(`${tag}-${part}p`, list, build, ["plain"]);
for (const vo of ["phone", "high", "fast", "dull"]) await recite(`${tag}-${part}${vo}`, list.filter((c: any) => c.other === vo), build, [vo]);
if (process.env.ENDS) await recite(`${tag}-${part}two`, list.filter((c: any) => (c.place === "open" || c.place === "first") && before(c)).map((c: any) => ({ ...c, pre: true, two: true })), (c: any) => pair(c, build(c)), ["plain"]);
process.exit(0);
