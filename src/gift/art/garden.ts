import { GIFT_GARDEN as G } from "../../theme/tokens";

import { corner, treeAt } from "../../scenes/art/cherry";
import { castleAt, cloud } from "../../scenes/art/princess";
import { hedge } from "../../scenes/art/rose";

/*
  The garden her welcome begins in (owner, 27 Dec): pink, princess, full of
  many kinds of flowers, and painted as the app's own themes are, with
  distance and light in it. Back to front: a rose sky with the low sun
  behind a far castle, misted hills, fields of flowers in drifts of color
  running down to us and growing as they come, blossom trees, a pale path,
  rose bushes at both sides, and the nearest flowers standing among them.
  The sky is left to the words.

  Drawn in layers, so they can move against one another and part when the
  door is behind them. The castle, trees, boughs and bushes are the themes'
  own drawings. Pure markup; colors from GIFT_GARDEN.
*/
const n = (v: number) => String(Math.round(v * 10) / 10);
const rnd = (i: number) => {
  const v = Math.sin(i * 91.7 + 47.3) * 43758.5453;
  return v - Math.floor(v);
};

export type Tone = "pink" | "blush" | "berry" | "cream" | "coral" | "lilac" | "butter" | "sky";
const TONES: Record<Tone, readonly [string, string, string]> = {
  pink: [G.pinkDeep, G.pink, G.pinkPale],
  blush: [G.pink, G.pinkPale, G.white],
  berry: [G.berry, G.pinkDeep, G.pink],
  cream: [G.butterPale, G.cream, G.white],
  coral: [G.coralDeep, G.coral, G.coralPale],
  lilac: [G.lilacDeep, G.lilac, G.lilacPale],
  butter: [G.gold, G.butter, G.butterPale],
  sky: [G.skyDeep, G.sky, G.skyPale],
};

/* The shades every flower is filled with, once in each drawing; `id` keeps two drawings on one page apart. */
export function shades(id: string): string {
  const up = (key: string, a: string, b: string, c: string) => `<linearGradient id="${id}${key}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="0.55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  return `${(Object.keys(TONES) as Tone[]).map((t) => up(t, ...TONES[t])).join("")}${up("leaf", G.leafDeep, G.leaf, G.leafPale)}<radialGradient id="${id}core"><stop offset="0.25" stop-color="${G.berry}" stop-opacity="0.32"/><stop offset="1" stop-color="${G.berry}" stop-opacity="0"/></radialGradient><radialGradient id="${id}sun" cx="0.35" cy="0.2" r="0.75"><stop offset="0" stop-color="${G.light}" stop-opacity="0.5"/><stop offset="0.6" stop-color="${G.light}" stop-opacity="0"/></radialGradient>`;
}

const put = (x: number, y: number, turn: number, inside: string) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)})">${inside}</g>`;

/* A broad petal standing on the origin, l tall and w to each side, its lip softly notched. */
const petal = (l: number, w: number, dip: number) =>
  `M0 0C${n(-w * 0.55)} ${n(-l * 0.12)} ${n(-w * 1.25)} ${n(-l * 0.62)} ${n(-w * 0.62)} ${n(-l * 0.95)}Q${n(-w * 0.28)} ${n(-l * 1.06)} 0 ${n(-l * (1 - dip))}Q${n(w * 0.28)} ${n(-l * 1.06)} ${n(w * 0.62)} ${n(-l * 0.95)}C${n(w * 1.25)} ${n(-l * 0.62)} ${n(w * 0.55)} ${n(-l * 0.12)} 0 0z`;

type Head = (id: string, r: number, tone: Tone, seed: number) => string;

/* Rings of petals closing on a gold heart. */
const peony: Head = (id, r, tone, seed) => {
  let out = "";
  ([[8, 1, 0.5], [6, 0.74, 0.42], [5, 0.48, 0.3]] as const).forEach(([count, l, w], ring) => {
    for (let i = 0; i < count; i++) out += `<path transform="rotate(${n((i / count) * 360 + ring * 27 + seed * 41)})" d="${petal(r * l * (0.94 + rnd(seed * 13 + ring * 7 + i) * 0.1), r * w, 0.08)}" fill="url(#${id}${tone})" stroke="${TONES[tone][0]}" stroke-width="0.6" stroke-opacity="0.4"/>`;
  });
  return `${out}<circle r="${n(r * 0.16)}" fill="${G.goldDeep}"/><circle r="${n(r * 0.1)}" fill="${G.gold}"/>`;
};
/* Two rows of thin white petals and a big yellow eye. */
const daisy: Head = (_, r, tone, seed) => {
  const row = (count: number, l: number, w: number, off: number) => {
    let d = "";
    for (let i = 0; i < count; i++) {
      const a = ((i + off) / count) * 6.2832 + seed;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const q = (u: number, v: number) => `${n((c * u - s * v) * r)} ${n((s * u + c * v) * r)}`;
      d += `M${q(0.15, 0)}C${q(0.4, w)} ${q(l * 0.95, w * 1.25)} ${q(l, 0)}C${q(l * 0.95, -w * 1.25)} ${q(0.4, -w)} ${q(0.15, 0)}z`;
    }
    return d;
  };
  const [a, b, c] = TONES[tone];
  return `<path d="${row(13, 1, 0.13, 0)}" fill="${tone === "cream" ? G.whiteShade : a}"/><path d="${row(13, 0.93, 0.12, 0.5)}" fill="${tone === "cream" ? c : b}"/><circle r="${n(r * 0.3)}" fill="${G.goldDeep}"/><circle cx="${n(-r * 0.03)}" cy="${n(-r * 0.04)}" r="${n(r * 0.24)}" fill="${G.gold}"/>`;
};
/* Eight wide petals, open and flat. */
const cosmos: Head = (id, r, tone, seed) => {
  let out = "";
  for (let i = 0; i < 8; i++) out += `<path transform="rotate(${n(i * 45 + seed * 20)})" d="${petal(r, r * 0.38, 0.1)}" fill="url(#${id}${tone})" stroke="${TONES[tone][0]}" stroke-width="0.4" stroke-opacity="0.35"/>`;
  return `${out}<circle r="${n(r * 0.19)}" fill="${G.gold}"/><circle r="${n(r * 0.09)}" fill="${G.goldDeep}"/>`;
};
const blossom: Head = (id, r, tone, seed) => {
  let out = "";
  for (let i = 0; i < 5; i++) out += `<path transform="rotate(${n(i * 72 + seed * 31)})" d="${petal(r, r * 0.5, 0.1)}" fill="url(#${id}${tone})"/>`;
  return `${out}<circle r="${n(r * 0.18)}" fill="${G.gold}"/>`;
};
/* A cup of three petals, standing. */
const tulip: Head = (id, r, tone) => {
  const [a] = TONES[tone];
  const side = (m: 1 | -1) => `<path d="M0 ${n(r * 0.75)}C${n(m * r * 0.95)} ${n(r * 0.7)} ${n(m * r * 0.95)} ${n(-r * 0.3)} ${n(m * r * 0.62)} ${n(-r * 1.02)}C${n(m * r * 0.2)} ${n(-r * 0.6)} 0 ${n(-r * 0.2)} 0 ${n(r * 0.75)}z" fill="url(#${id}${tone})"/>`;
  return `<path d="M${n(-r * 0.4)} ${n(-r * 0.2)}Q0 ${n(-r * 1.3)} ${n(r * 0.4)} ${n(-r * 0.2)}z" fill="${a}"/>${side(-1)}${side(1)}<path d="M0 ${n(r * 0.78)}C${n(-r * 0.7)} ${n(r * 0.5)} ${n(-r * 0.6)} ${n(-r * 0.4)} 0 ${n(-r * 0.92)}C${n(r * 0.6)} ${n(-r * 0.4)} ${n(r * 0.7)} ${n(r * 0.5)} 0 ${n(r * 0.78)}z" fill="url(#${id}${tone})" stroke="${a}" stroke-width="0.5" stroke-opacity="0.4"/>`;
};
/* A spike of many small florets, its tip the palest. */
const spike: Head = (_, r, tone, seed) => {
  const [a, b, c] = TONES[tone];
  const rows: [string, string] = ["", ""];
  for (let i = 0; i < 9; i++) {
    const y = -r * 1.5 + i * r * 0.36;
    const wide = r * (0.1 + Math.min(i, 5) * 0.055);
    for (const m of [-1, 0, 1]) {
      const z = r * (0.13 + Math.min(i, 5) * 0.018);
      rows[(i + m + 2 + seed) % 2] += `M${n(m * wide - z)} ${n(y + Math.abs(m) * r * 0.1)}a${n(z)} ${n(z * 1.15)} 0 1 1 ${n(z * 2)} 0a${n(z)} ${n(z * 1.15)} 0 1 1 ${n(-z * 2)} 0z`;
    }
  }
  return `<path d="${rows[0]}" fill="${a}"/><path d="${rows[1]}" fill="${b}"/><circle cy="${n(-r * 1.6)}" r="${n(r * 0.12)}" fill="${c}"/>`;
};
const HEADS = { peony, daisy, cosmos, blossom, tulip, spike };
/* A head with the light on it: shade gathered at its heart, the sun on its upper side, and turned a little away from us by `tip`. */
function lit(id: string, kind: Kind, r: number, tone: Tone, seed: number, tip = 1): string {
  const flat = kind !== "tulip" && kind !== "spike";
  const head = HEADS[kind](id, r, tone, seed);
  if (!flat) return head;
  return `<g transform="scale(1 ${n(tip * 10) as unknown as number / 10})"><circle cx="${n(r * 0.06)}" cy="${n(r * 0.14)}" r="${n(r * 0.98)}" fill="${G.shadow}" opacity="0.16"/>${head}<circle r="${n(r * 0.62)}" fill="url(#${id}core)"/><circle r="${n(r)}" fill="url(#${id}sun)"/></g>`;
}
type Kind = keyof typeof HEADS;

/* One flower head by itself, for the door's corners. */
export const bloom = (id: string, kind: Kind, x: number, y: number, r: number, tone: Tone, seed: number) => put(x, y, 0, lit(id, kind, r, tone, seed));

export function leaf(id: string, x: number, y: number, l: number, turn: number): string {
  const w = l * 0.24;
  return put(x, y, turn, `<path d="M0 0C${n(-w * 1.3)} ${n(-l * 0.3)} ${n(-w)} ${n(-l * 0.75)} 0 ${n(-l)}C${n(w)} ${n(-l * 0.75)} ${n(w * 1.3)} ${n(-l * 0.3)} 0 0z" fill="url(#${id}leaf)"/>`);
}

/* Where the ground begins, and the path across it: its middle and half its width at depth t, 0 far to 1 near. */
export const skyline = (h: number) => h * 0.645;
type Way = (w: number, t: number) => { x: number; half: number };
const path: Way = (w, t) => ({ x: w * (0.5 + 0.13 * Math.sin(t * 5.2 + 0.4) * (0.25 + t * 0.75)), half: w * (0.006 + 0.13 * Math.pow(t, 1.25)) });
/* Where it meets the sky. */
export const pathX = (w: number) => path(w, 0).x;
/* Two colors mixed. */
const mix = (a: string, b: string, t: number) => {
  const ch = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, "0")).join("")}`;
};

function ridge(w: number, h: number, y: (x: number) => number, fill: string): string {
  let d = `M0 ${n(h)}`;
  for (let i = 0; i <= 30; i++) d += `L${n((w * i) / 30)} ${n(y((w * i) / 30))}`;
  return `<path d="${d}L${n(w)} ${n(h)}z" fill="${fill}"/>`;
}

/*
  Drifts of flowers over the ground, row on row, each nearer row larger,
  brighter and more open. Thousands of petals, so each is only a round dab:
  a hair of a line with round ends, one path to a row and color, the whole
  field pressed a little flat as ground seen from standing height is.
*/
const DRIFT: readonly Tone[] = ["pink", "lilac", "cream", "coral", "blush", "berry", "butter", "lilac"];
const FLAT = 0.8;
/* Dabs as one path, each move told from the last to keep the drawing small. */
function pen() {
  let d = "";
  let px = 0;
  let py = 0;
  return {
    dab(x: number, y: number) {
      const ax = Math.round(x * 10);
      const ay = Math.round((y / FLAT) * 10);
      d += d ? `m${(ax - px - 1) / 10} ${(ay - py) / 10}h.1` : `M${ax / 10} ${ay / 10}h.1`;
      px = ax;
      py = ay;
    },
    path: () => d,
  };
}
function fields(w: number, h: number, way: Way = path, ROWS = 31): string {
  const top = skyline(h) + 7;
  const deep = h - top;
  let out = "";
  for (let i = 0; i < ROWS; i++) {
    const t = i / (ROWS - 1);
    const d = Math.pow(t, 1.5);
    const y = top + deep * d;
    const r = 0.95 + 6.4 * Math.pow(t, 1.3);
    const air = Math.max(0, 0.6 - t * 1.1);
    const p = way(w, d);
    const petals: Partial<Record<Tone, [ReturnType<typeof pen>, ReturnType<typeof pen>]>> = {};
    const hearts = pen();
    const under = pen();
    let blades = "";
    let k = 0;
    for (let x = -8 + rnd(i) * r * 3; x < w + 8; x += r * (1.5 + rnd(i * 53 + k) * (1.5 + t * 1.3))) {
      k++;
      const q = i * 97 + k;
      const cy = y + (rnd(q * 1.7) - 0.5) * r * 3.4;
      if (Math.abs(x - p.x) < p.half + r * 0.5) continue;
      /* A drift keeps its color for a while, then gives way to the next, sown in sweeps toward the castle. */
      const sweep = (x - p.x) / (26 + 130 * t) + Math.sin(t * 7 + x * 0.013) * 0.7 + (rnd(q * 3.1) - 0.5) * 0.9 + (x < p.x ? 40 : 43);
      const tone = DRIFT[((Math.floor(sweep) % DRIFT.length) + DRIFT.length) % DRIFT.length];
      const set = (petals[tone] ??= [pen(), pen()]);
      if (r < 3) {
        set[0].dab(x, cy + r * 0.25);
        set[1].dab(x - r * 0.2, cy - r * 0.2);
      } else {
        const turn = rnd(q * 5) * 6;
        for (let a = turn, m = 0; m < 5; m++, a += 1.2566) {
          set[0].dab(x + Math.cos(a) * r * 0.54, cy + r * 0.14 + Math.sin(a) * r * 0.44);
          set[1].dab(x + Math.cos(a) * r * 0.5 - r * 0.05, cy + Math.sin(a) * r * 0.4 - r * 0.06);
        }
        hearts.dab(x, cy);
      }
      if (k % 2 || r < 3) under.dab(x + r * 0.3, cy + r * 0.9);
      if (r > 1.5 && rnd(q * 7) > 0.35) blades += `M${n(x + r * 0.6)} ${n(cy + r * 2)}q0 ${n(-r * 1.5)} ${n((rnd(q) - 0.45) * r * 2)} ${n(-r * (2 + rnd(q * 2) * 1.6))}`;
    }
    const draw = (d1: string, color: string, wide: number, o = 1) => (d1 ? `<path d="${d1}" stroke="${color}" stroke-width="${n(wide)}"${o < 1 ? ` opacity="${o}"` : ""}/>` : "");
    const small = r < 3;
    out += draw(blades, mix(i % 2 ? G.leaf : G.leafDeep, G.haze, air), Math.max(0.5, r * 0.22));
    out += `<g transform="scale(1 ${FLAT})">${draw(under.path(), mix(G.groundDeep, G.haze, air), r * 2.5, 0.5)}`;
    for (const [tone, [a, b]] of Object.entries(petals) as [Tone, [ReturnType<typeof pen>, ReturnType<typeof pen>]][]) out += draw(a.path(), mix(TONES[tone][0], G.haze, air * 0.9), small ? r * 2 : r * 1.02) + draw(b.path(), mix(mix(TONES[tone][1], TONES[tone][2], 0.35), G.haze, air * 0.8), small ? r * 1.35 : r * 0.78);
    out += `${draw(hearts.path(), G.gold, r * 0.44)}</g>`;
  }
  return `<g fill="none" stroke-linecap="round">${out}</g>`;
}

const stop = (o: number, c: string, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;

/* The sky, the low sun and the hills. */
export function heavens(w: number, h: number): string {
  const y0 = skyline(h);
  const s = Math.min(w / 393, h / 760);
  return `<defs>
<linearGradient id="gvs" x1="0" y1="0" x2="0" y2="1">${stop(0, G.skyTop)}${stop(0.34, G.skyMid)}${stop(0.62, G.skyLow)}</linearGradient>
<radialGradient id="gvl" gradientUnits="userSpaceOnUse" cx="${n(pathX(w) + 26 * s)}" cy="${n(y0 - 44 * s)}" r="${n(w * 0.85)}">${stop(0, G.light, 0.95)}${stop(0.22, G.light, 0.6)}${stop(1, G.light, 0)}</radialGradient>
<linearGradient id="gvc" x1="0" y1="0" x2="0" y2="1">${stop(0, G.white, 0.95)}${stop(1, G.cloud, 0.25)}</linearGradient>
<linearGradient id="gvf" x1="0" y1="0" x2="0" y2="1">${stop(0, G.far)}${stop(0.32, G.haze)}</linearGradient>
<linearGradient id="gvm" x1="0" y1="0" x2="0" y2="1">${stop(0, G.farNear)}${stop(0.3, G.haze)}</linearGradient>
</defs>
<rect width="${w}" height="${h}" fill="url(#gvs)"/>
${cloud(w * 0.14, h * 0.2, 17 * s, "url(#gvc)", 0.5)}${cloud(w * 0.9, h * 0.14, 20 * s, "url(#gvc)", 0.55)}${cloud(w * 0.86, h * 0.46, 13 * s, "url(#gvc)", 0.6)}${cloud(w * 0.1, h * 0.5, 15 * s, "url(#gvc)", 0.65)}
<rect width="${w}" height="${h}" fill="url(#gvl)"/>
${ridge(w, h, (x) => y0 - s * (50 + 20 * Math.cos((x / w) * 7.4 + 0.5) + 9 * Math.sin((x / w) * 15 + 2)), "url(#gvf)")}
${ridge(w, h, (x) => y0 - s * (24 + 11 * Math.cos((x / w) * 9 + 2.4) + 5 * Math.sin((x / w) * 17)), "url(#gvm)")}`;
}

/* The ground, the path and the flowers, the sky left clear. `way` is the path to draw. */
function meadow(w: number, h: number, way: Way, rows: number): string {
  const y0 = skyline(h);
  const s = Math.min(w / 393, h / 760);
  const cx = pathX(w);
  let edge = "";
  let back = "";
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const p = way(w, t);
    const y = y0 + 2 + (h - y0) * t;
    edge += `${i ? "L" : "M"}${n(p.x - p.half)} ${n(y)}`;
    back = `L${n(p.x + p.half)} ${n(y)}${back}`;
  }
  return `<defs><linearGradient id="gvg" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y0)}" x2="0" y2="${n(h)}">${stop(0, G.groundFar)}${stop(0.3, G.ground)}${stop(1, G.groundDeep)}</linearGradient>
<linearGradient id="gvp" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y0)}" x2="0" y2="${n(h)}">${stop(0, G.white)}${stop(1, G.pathNear)}</linearGradient></defs>
<path d="M0 ${n(y0 + 6 * s)}Q${n(w * 0.28)} ${n(y0 - 4 * s)} ${n(cx)} ${n(y0 + 1 * s)}T${n(w)} ${n(y0 + 5 * s)}V${n(h)}H0z" fill="url(#gvg)"/>
<path d="${edge}${back}z" fill="url(#gvp)" stroke="${G.groundDeep}" stroke-opacity="0.25" stroke-width="1.6"/>
${fields(w, h, way, rows)}`;
}
/* The ground she sees from the garden, and the ground she walks over: there the path runs straight to `from`, so it looks the same however near she is. */
export const lawn = (w: number, h: number): string => {
  const y0 = skyline(h);
  const s = Math.min(w / 393, h / 760);
  return `${treeAt(w * 0.31, y0 + 11 * s, 30 * s, 301, 0.62, 0.5)}${treeAt(w * 0.7, y0 + 12 * s, 34 * s, 302, 0.66, 0.5)}${meadow(w, h, path, 31)}`;
};
export const avenue = (w: number, h: number, from: { fx: number; fy: number }): string => {
  const y0 = skyline(h) + 2;
  return meadow(w, h, (_, t) => ({ x: from.fx, half: (y0 + (h - y0) * t - from.fy) * 0.3 }), 22);
};

/* Everything beyond the bushes, in one. */
export function vista(w: number, h: number): string {
  const y0 = skyline(h);
  const s = Math.min(w / 393, h / 760);
  return `${heavens(w, h)}<g opacity="0.93">${castleAt(pathX(w), y0 + 3 * s, 0.98 * s)}</g>${lawn(w, h)}`;
}

export type Side = "l" | "r";
/* The blossom trees and their ground, one side of the path. */
export function grove(side: Side, w: number, h: number): string {
  const y0 = skyline(h);
  const s = Math.min(w / 393, h / 760);
  return side === "l" ? treeAt(w * 0.2, y0 + 30 * s, 62 * s, 233, 0.9, 0.8) + treeAt(w * 0.02, y0 + 62 * s, 122 * s, 211, 1, 1.25) : treeAt(w * 0.83, y0 + 34 * s, 70 * s, 251, 0.9, 0.8) + treeAt(w * 0.985, y0 + 72 * s, 138 * s, 157, 1, 1.25);
}

/* [kind, tone, x from its own edge, how high, size, how far tipped away]. Back to front. */
type Plant = readonly [Kind, Tone, number, number, number, number];
const NEAR: Record<Side, readonly Plant[]> = {
  l: [
    ["spike", "lilac", 20, 214, 19, 1], ["cosmos", "pink", 50, 196, 19, 0.8], ["spike", "berry", 76, 168, 15, 1], ["daisy", "cream", 8, 168, 19, 0.7], ["tulip", "coral", 100, 138, 15, 1],
    ["cosmos", "lilac", 64, 136, 19, 0.7], ["daisy", "cream", 34, 122, 21, 0.8], ["tulip", "butter", 126, 104, 14, 1], ["cosmos", "coral", 94, 92, 19, 0.7], ["daisy", "cream", 146, 66, 15, 0.7],
    ["peony", "blush", 22, 72, 34, 0.9], ["blossom", "sky", 66, 78, 11, 0.8], ["peony", "pink", 84, 36, 31, 0.8], ["cosmos", "butter", 128, 34, 18, 0.7], ["daisy", "cream", 42, 20, 22, 0.8], ["blossom", "lilac", 162, 20, 13, 0.7],
  ],
  r: [
    ["spike", "sky", 26, 224, 19, 1], ["daisy", "cream", 56, 188, 18, 0.8], ["spike", "lilac", 84, 160, 15, 1], ["cosmos", "coral", 10, 178, 20, 0.75], ["tulip", "pink", 108, 128, 15, 1],
    ["tulip", "butter", 68, 142, 16, 1], ["cosmos", "pink", 36, 126, 21, 0.75], ["daisy", "cream", 98, 88, 18, 0.7], ["cosmos", "lilac", 134, 70, 17, 0.7],
    ["peony", "berry", 24, 66, 34, 0.9], ["blossom", "butter", 68, 74, 11, 0.8], ["peony", "cream", 82, 32, 30, 0.8], ["daisy", "cream", 126, 32, 19, 0.7], ["blossom", "pink", 48, 14, 16, 0.8], ["cosmos", "coral", 156, 14, 16, 0.7],
  ],
};

/* What stands nearest, one side: rose bushes, dark at the foot, and tall flowers growing up through them. */
export function border(side: Side, w: number, h: number): string {
  const s = Math.min(w / 393, h / 760);
  const id = `gb${side}`;
  const at = (x: number) => (side === "l" ? x * s : w - x * s);
  const dir = side === "l" ? 1 : -1;
  const bushes = hedge(
    [
      { x: at(8), foot: h + 8, w: 176 * s, h: 176 * s, roses: 9, tone: side === "l" ? 1 : 0 },
      { x: at(92), foot: h + 10, w: 150 * s, h: 104 * s, roses: 7, tone: 2 },
    ],
    s,
    0.08,
  );
  let out = "";
  NEAR[side].forEach(([kind, tone, px, high, r, tip], k) => {
    const x = at(px);
    const y = h - high * s;
    const q = r * s;
    const lean = dir * (4 + rnd(k + (side === "l" ? 0 : 40)) * 9);
    if (high > 60) {
      const down = kind === "spike" ? q * 0.8 : kind === "tulip" ? q * 0.7 : 0;
      out += `<path d="M${n(x - lean * 1.6)} ${n(h + 10)}Q${n(x - lean * 1.5)} ${n(y + high * s * 0.45)} ${n(x)} ${n(y + down)}" fill="none" stroke="url(#${id}stem)" stroke-width="${n(1.3 + q * 0.05)}" stroke-linecap="round"/>`;
      const long = (22 + rnd(k + 60) * 14) * s;
      out += leaf(id, x - lean * 0.9, y + high * s * 0.36, long, 28 + rnd(k) * 26) + leaf(id, x - lean * 1.1, y + high * s * 0.52, long * 0.9, -30 - rnd(k + 30) * 24);
    }
    out += put(x, y, lean, lit(id, kind, q, tone, k, tip));
  });
  return `<defs>${shades(id)}<linearGradient id="${id}stem" gradientUnits="userSpaceOnUse" x1="0" y1="${n(h - 220 * s)}" x2="0" y2="${n(h)}"><stop offset="0" stop-color="${G.leaf}"/><stop offset="1" stop-color="${G.leafDeep}"/></linearGradient></defs>${bushes}${out}`;
}

/* The blossom bough in one top corner. */
export const canopy = (side: Side, w: number): string => corner(w, side === "l" ? 0 : 1);

/* One loose petal, in a box s by s. */
export function loose(s: number, k: number): string {
  const id = `gp${k}`;
  return `<defs>${shades(id)}</defs>${put(s / 2, s * 0.95, 0, `<path d="${petal(s * 0.85, s * 0.42, 0.1)}" fill="url(#${id}${(["pink", "blush", "coral"] as const)[k % 3]})"/>`)}`;
}

/* One wing of a butterfly, hinged at its left edge, in a box s wide and 1.4 s tall. */
export function wing(s: number, k: number): string {
  const [a, b, c] = TONES[(["lilac", "coral", "butter"] as const)[k % 3]];
  const q = (x: number, y: number) => `${n(x * s)} ${n(y * s)}`;
  return `<path d="M${q(0, 0.72)}C${q(0.1, 0.1)} ${q(0.7, -0.08)} ${q(0.95, 0.12)}C${q(1.08, 0.4)} ${q(0.6, 0.76)} ${q(0, 0.76)}z" fill="${b}" stroke="${a}" stroke-width="${n(s * 0.05)}"/><path d="M${q(0, 0.72)}C${q(0.5, 0.7)} ${q(0.86, 0.86)} ${q(0.7, 1.16)}C${q(0.5, 1.4)} ${q(0.12, 1.16)} ${q(0, 0.76)}z" fill="${c}" stroke="${a}" stroke-width="${n(s * 0.05)}"/><circle cx="${n(s * 0.7)}" cy="${n(s * 0.3)}" r="${n(s * 0.09)}" fill="${G.white}"/>`;
}

/* The few flowers that grow on a window's frame, w by h: a bunch at one foot and a couple on the opposite shoulder. Each window has its own. */
export function spray(w: number, h: number, k: number): string {
  const id = `gs${k}`;
  const bunch: readonly (readonly [Kind, Tone, number, number, number])[] = (
    [
      [["cosmos", "pink", 2, -2, 17], ["daisy", "cream", 24, 4, 13], ["blossom", "butter", -2, -26, 9], ["blossom", "lilac", 42, 6, 8]],
      [["peony", "blush", 4, -2, 19], ["blossom", "coral", 28, 4, 11], ["daisy", "cream", 2, -28, 11], ["blossom", "sky", 44, 6, 7]],
      [["daisy", "cream", 2, -4, 17], ["cosmos", "lilac", 26, 2, 14], ["blossom", "pink", 0, -28, 10], ["blossom", "butter", 45, 6, 7]],
      [["cosmos", "coral", 4, -2, 18], ["blossom", "pink", 28, 4, 11], ["daisy", "cream", 0, -28, 11], ["blossom", "lilac", 44, 6, 8]],
    ] as const
  )[k % 4];
  const top = [["blossom", "pink"], ["daisy", "cream"], ["cosmos", "coral"], ["blossom", "blush"]][k % 4] as [Kind, Tone];
  /* On a round arch, the shoulder at 45 degrees. */
  const q = (w / 2) * 0.7071;
  const inside = `${leaf(id, 6, h - 6, 26, -30)}${leaf(id, 22, h + 2, 24, 70)}${bunch.map(([kind, tone, x, y, r], i) => put(x, h - 4 + y, 0, lit(id, kind, r, tone, k + i))).join("")}${leaf(id, w / 2 + q, w / 2 - q, 20, 110)}${put(w / 2 + q, w / 2 - q, 0, lit(id, top[0], 13, top[1], k))}${put(w / 2 + q + 15, w / 2 - q + 15, 0, blossom(id, 8, "butter", k))}`;
  return `<defs>${shades(id)}</defs>${k % 2 ? `<g transform="translate(${n(w)} 0) scale(-1 1)">${inside}</g>` : inside}`;
}
