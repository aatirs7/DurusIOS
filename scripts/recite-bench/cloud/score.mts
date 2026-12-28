/* score.mts <tag...>: for each word looked at, every one-sound change and how much likelier it is than the word written (CTC, all timings, natural log). Writes out/<tag>.sc.jsonl. */
import { openSync, readFileSync, readSync, writeFileSync } from "node:fs";
import { WORK, index, sounds } from "./lib.mts";
const TOK = "|ءبتثجحخدذرزسشصضطظعغفقكلمنهويںaiuAIU~", id = new Map([...TOK].map((c, i) => [c, i + 1]));
const TRY = [..."ءبتثجحخدذرزسشصضطظعغفقكلمنهويaiuAIU"], V = 38, NO = -Infinity;
const add = (a: number, b: number) => (a === NO ? b : b === NO ? a : a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b)));
/* The crop starts and ends partway through the words either side, so any end of the one before and any beginning of the one after will do. */
const near = (wi: number, d: number) => { const a = index.words[wi], b = index.words[wi + d]; return b && b.surah === a.surah && b.ayah === a.ayah ? sounds(wi + d) : ""; };
/* Forward and backward once, then each change only needs its own state walked. Neighbours equal to the new sound must have a gap between. */
export function changes(lp: Float32Array, n: number, ids: number[], from: number, to: number, cut = false) {
  const S = ids.length * 2 + 1, end = 2 * to - (cut && to - from > 1 ? 3 : 1), tk = (s: number) => (s & 1 ? ids[s >> 1] : 0);
  const A = new Float64Array(n * S).fill(NO), B = new Float64Array(n * S).fill(NO);
  for (let s = 0; s <= 2 * from + 1; s++) A[s] = lp[tk(s)];
  for (let t = 1; t < n; t++) for (let s = 0; s < S; s++) { let v = A[(t - 1) * S + s]; if (s > 0) v = add(v, A[(t - 1) * S + s - 1]); if (s > 1 && s & 1 && tk(s) !== tk(s - 2)) v = add(v, A[(t - 1) * S + s - 2]); A[t * S + s] = v + lp[t * V + tk(s)]; }
  /* B: likelihood of frames t.. given in state s at t (its own emission included). */
  for (let s = end; s < S; s++) B[(n - 1) * S + s] = lp[(n - 1) * V + tk(s)];
  for (let t = n - 2; t >= 0; t--) for (let s = 0; s < S; s++) { let v = B[(t + 1) * S + s]; if (s + 1 < S) v = add(v, B[(t + 1) * S + s + 1]); if (s + 2 < S && s & 1 && tk(s) !== tk(s + 2)) v = add(v, B[(t + 1) * S + s + 2]); B[t * S + s] = v + lp[t * V + tk(s)]; }
  let written = NO; for (let s = end; s < S; s++) written = add(written, A[(n - 1) * S + s]); const out: [number, string, number][] = [];
  /* Which of the sounds asked about are in the crop: the likeliest first and last. For training, which needs exactly what is there. */
  let first = 0, last = end; for (let s = 1; s <= 2 * from + 1; s++) if (B[s] > B[first]) first = s; for (let s = end; s < S; s++) if (A[(n - 1) * S + s] > A[(n - 1) * S + last]) last = s;
  const there = [first >> 1, (last + 1) >> 1];
  if (written === NO) return { written, out, there };
  for (let k = from; k < to; k++) { const s = 2 * k + 1;
    for (const c of TRY) { const x = id.get(c)!; if (x === ids[k]) continue;
      let f = NO, tot = NO;
      for (let t = 0; t < n; t++) {
        let v = f; if (t === 0) { if (k === from) v = 0; } else { v = add(v, A[(t - 1) * S + s - 1]); if (s > 1 && ids[k - 1] !== x) v = add(v, A[(t - 1) * S + s - 2]); }
        f = v + lp[t * V + x];
        if (t === n - 1) { if (s >= end) tot = add(tot, f); } else { let o = B[(t + 1) * S + s + 1]; if (s + 2 < S && ids[k + 1] !== x) o = add(o, B[(t + 1) * S + s + 2]); tot = add(tot, f + o); }
      }
      for (let e = end; e < s; e++) tot = add(tot, A[(n - 1) * S + e]);
      if (tot - written > 1.5) out.push([k - from, c, +(tot - written).toFixed(1)]);
    } }
  return { written, out, there };
}
if (process.argv[1].endsWith("score.mts")) for (const tag of process.argv.slice(2)) {
  const fd = openSync(`${WORK}/out/${tag}.bin`, "r"), rows: string[] = []; const t0 = Date.now();
  for (const line of readFileSync(`${WORK}/out/${tag}.jsonl`, "utf8").split("\n").filter(Boolean)) {
    const { sites, ...c } = JSON.parse(line);
    const w = sites.map(([wi, pv, nx, conf, pa, pb, , , n, off, js]: any[]) => {
      const [pr, me, ne] = [near(wi, -1), sounds(wi), near(wi, 1)];
      const buf = Buffer.alloc(n * 78); readSync(fd, buf, 0, n * 78, off * 78); const q = new Int16Array(buf.buffer, buf.byteOffset, n * 39);
      const lp = new Float32Array(n * V); for (let t = 0; t < n; t++) for (let j = 0; j < V; j++) lp[t * V + j] = q[t * 39 + j] / 256;
      const { written, out, there } = changes(lp, n, [...(pr + me + ne)].map((x) => id.get(x)!), pr.length, pr.length + me.length, pa === 1);
      return { wi, pw: pr ? wi - 1 : null, nw: ne ? wi + 1 : null, there, pv, nx, conf, pa, pb, n, fit: +written.toFixed(1), app: js.filter((j: any) => j[1] === "confirmed"), ch: out.sort((a, b) => b[2] - a[2]).slice(0, 12) };
    });
    rows.push(JSON.stringify({ ...c, w }));
  }
  writeFileSync(`${WORK}/out/${tag}.sc.jsonl`, rows.join("\n") + "\n"); console.log(tag, rows.length, Math.round((Date.now() - t0) / 1000) + "s");
}
