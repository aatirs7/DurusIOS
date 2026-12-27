import { SCENE_ART } from "../../theme/tokens";

/*
  Princess: a castle on a hill at sunset. Slender round towers with pointed
  roofs and gold finials, warm lit windows, a pale road winding down from
  the gate, soft hills in layers and a few clouds in the top corners.

  Pure SVG markup for a w by h window: no React, and no colours of its own
  (SCENE_ART.princess in theme/tokens). Everything stands in the lower 45%
  of the window and the top corners, and is anchored to the top of the tab
  bar (the bottom 84pt), so the castle is whole on a small phone too.
*/
const A = SCENE_ART.princess;

const f = (n: number) => n.toFixed(1);

/* The tab bar's height: the scene stands on its top edge. */
const TAB = 84;

type Frame = { w: number; h: number; base: number; band: number; cx: number; s: number; foot: number };

/* Where things stand: the band of scenery, the castle's centre line, its scale (pt a unit) and the y of its foot. */
function frame(w: number, h: number): Frame {
  const base = h - TAB;
  const band = base - h * 0.55;
  const cx = w * 0.63;
  const s = Math.min((band * 0.54) / 116, (w * 0.42) / 100);
  const foot = mid(cx, { w, base, band, cx }) + 3 * s;
  return { w, h, base, band, cx, s, foot };
}

/* The three ridges, as heights at x. */
function far(x: number, fr: Pick<Frame, "w" | "base" | "band">): number {
  const t = x / fr.w;
  return fr.base - fr.band * (0.36 + 0.06 * Math.sin(t * 4.2 + 0.4) + 0.03 * Math.sin(t * 9.5 + 2.1));
}
function mid(x: number, fr: Pick<Frame, "w" | "base" | "band" | "cx">): number {
  const t = x / fr.w;
  const d = (x - fr.cx) / (fr.w * 0.33);
  return fr.base - fr.band * (0.15 + 0.04 * Math.sin(t * 5.2 + 1.2) + 0.16 * Math.exp(-d * d * d * d));
}
function near(x: number, fr: Pick<Frame, "w" | "base" | "band">): number {
  const t = x / fr.w;
  return fr.base - fr.band * (0.085 + 0.06 * Math.sin(t * 3.4 + 3.9) + 0.02 * Math.sin(t * 8.3 + 1));
}

/* A ridge as a filled shape down to the bottom of the window. */
function ridge(fr: Frame, y: (x: number) => number, fill: string, opacity = 1): string {
  const steps = 40;
  let d = `M0 ${f(y(0))}`;
  for (let i = 1; i <= steps; i++) {
    const x = (fr.w * i) / steps;
    d += ` L${f(x)} ${f(y(x))}`;
  }
  return `<path d="${d} L${f(fr.w)} ${f(fr.h)} L0 ${f(fr.h)} Z" fill="${fill}" opacity="${opacity}"/>`;
}

/* A cloud: one path of overlapping rounds over a flat foot, so it fills as one soft shape. */
export function cloud(x: number, y: number, r: number, fill: string, opacity: number): string {
  const lobes: [number, number, number][] = [
    [-1.9, 0.1, 0.62],
    [-1.05, -0.28, 0.86],
    [0, -0.55, 1.08],
    [1.1, -0.2, 0.82],
    [1.95, 0.12, 0.58],
  ];
  let d = "";
  for (const [dx, dy, k] of lobes) {
    const cx = x + dx * r;
    const cy = y + dy * r;
    const q = k * r;
    d += `M${f(cx - q)} ${f(cy)} A${f(q)} ${f(q)} 0 1 1 ${f(cx + q)} ${f(cy)} A${f(q)} ${f(q)} 0 1 1 ${f(cx - q)} ${f(cy)} Z `;
  }
  d += `M${f(x - 2.3 * r)} ${f(y + 0.1 * r)} L${f(x + 2.3 * r)} ${f(y + 0.1 * r)} L${f(x + 2.0 * r)} ${f(y + 0.62 * r)} Q${f(x)} ${f(y + 0.8 * r)} ${f(x - 2.0 * r)} ${f(y + 0.62 * r)} Z`;
  return `<path d="${d.trim()}" fill="${fill}" opacity="${opacity}"/>`;
}

/* A thin streak of cloud, lit from below by the sun. */
function streak(x: number, y: number, len: number, thick: number, fill: string, opacity: number): string {
  return `<path d="M${f(x - len / 2)} ${f(y)} Q${f(x - len * 0.1)} ${f(y - thick)} ${f(x + len / 2)} ${f(y - thick * 0.2)} Q${f(x + len * 0.05)} ${f(y + thick * 0.7)} ${f(x - len / 2)} ${f(y)} Z" fill="${fill}" opacity="${opacity}"/>`;
}

/* A slim pointed tree standing at (x, y). */
function tree(x: number, y: number, ht: number, fill: string, opacity: number): string {
  const wd = ht * 0.2;
  return `<path d="M${f(x)} ${f(y - ht)} C${f(x + wd * 0.5)} ${f(y - ht * 0.7)} ${f(x + wd * 1.25)} ${f(y - ht * 0.2)} ${f(x + wd * 0.5)} ${f(y + 1)} L${f(x - wd * 0.5)} ${f(y + 1)} C${f(x - wd * 1.25)} ${f(y - ht * 0.2)} ${f(x - wd * 0.5)} ${f(y - ht * 0.7)} ${f(x)} ${f(y - ht)} Z" fill="${fill}" opacity="${opacity}"/>`;
}

/* A four pointed glint. */
function glint(x: number, y: number, r: number, fill: string, opacity: number): string {
  const k = r * 0.16;
  return `<path d="M${f(x)} ${f(y - r)} Q${f(x + k)} ${f(y - k)} ${f(x + r)} ${f(y)} Q${f(x + k)} ${f(y + k)} ${f(x)} ${f(y + r)} Q${f(x - k)} ${f(y + k)} ${f(x - r)} ${f(y)} Q${f(x - k)} ${f(y - k)} ${f(x)} ${f(y - r)} Z" fill="${fill}" opacity="${opacity}"/>`;
}

/* ---------- The castle, in its own units: x from its centre line, heights up from its foot ---------- */

type Tower = { x: number; w: number; top: number; roof: number; wins: number[]; flag?: boolean };

/* Back to front. */
const BACK: Tower[] = [
  { x: -9, w: 6, top: 72, roof: 17, wins: [64] },
  { x: 12.5, w: 5, top: 80, roof: 15, wins: [73] },
  { x: -29, w: 7, top: 50, roof: 16, wins: [43] },
  { x: 31, w: 6.5, top: 55, roof: 16, wins: [48] },
];
const FRONT: Tower[] = [
  { x: 2, w: 14, top: 80, roof: 34, wins: [70, 56], flag: true },
  { x: -18, w: 10, top: 60, roof: 25, wins: [51] },
  { x: 21, w: 9.5, top: 66, roof: 26, wins: [57, 45] },
  { x: -41, w: 11, top: 40, roof: 23, wins: [31] },
  { x: 43, w: 10.5, top: 45, roof: 23, wins: [36] },
];

/* Every lit window, in castle units: [x, height of its sill, width, height]. */
function windowsUnits(): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const t of [...BACK, ...FRONT]) {
    const ww = Math.min(2.6, t.w * 0.26);
    for (const y of t.wins) out.push([t.x - t.w * 0.08, y, ww, ww * 2.3]);
  }
  /* The keep's row of tall windows, and one each side of the gate. */
  for (const x of [-11, 14.5]) out.push([x, 31, 2.4, 6]);
  for (const x of [-27, 33]) out.push([x, 12, 2, 4.4]);
  return out;
}

function arched(x: number, y: number, ww: number, wh: number, fill: string, opacity = 1): string {
  const r = ww / 2;
  return `<path d="M${f(x - r)} ${f(y)} L${f(x - r)} ${f(y - wh + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y - wh + r)} L${f(x + r)} ${f(y)} Z" fill="${fill}" opacity="${opacity}"/>`;
}

function tower(t: Tower, cx: number, foot: number, s: number): string {
  const x = cx + t.x * s;
  const half = (t.w * s) / 2;
  const top = foot - t.top * s;
  const tip = top - t.roof * s;
  const eave = half + 1.6 * s;
  let m = `<rect x="${f(x - half)}" y="${f(top)}" width="${f(half * 2)}" height="${f(t.top * s + 2)}" fill="url(#princessWall)"/>`;
  /* The gallery under the roof, a little wider than the tower, and its shadow on the wall. */
  m += `<rect x="${f(x - half)}" y="${f(top + 2.4 * s)}" width="${f(half * 2)}" height="${f(2.2 * s)}" fill="${A.shade}" opacity="0.55"/>`;
  m += `<rect x="${f(x - half - 1.1 * s)}" y="${f(top - 0.4 * s)}" width="${f(half * 2 + 2.2 * s)}" height="${f(3 * s)}" rx="${f(0.6 * s)}" fill="url(#princessWall)"/>`;
  /* The roof: a pointed cone, its sides drawn in a little so it reads slender. */
  m += `<path d="M${f(x - eave)} ${f(top)} Q${f(x - half * 0.42)} ${f(top - t.roof * s * 0.42)} ${f(x)} ${f(tip)} Q${f(x + half * 0.42)} ${f(top - t.roof * s * 0.42)} ${f(x + eave)} ${f(top)} Q${f(x)} ${f(top + 1.5 * s)} ${f(x - eave)} ${f(top)} Z" fill="url(#princessRoof)"/>`;
  /* The finial, and on the tallest a pennant. */
  m += `<path d="M${f(x)} ${f(tip + 1.5 * s)} L${f(x)} ${f(tip - 4.6 * s)}" stroke="${A.goldDeep}" stroke-width="${f(Math.max(0.6, 0.55 * s))}" stroke-linecap="round"/>`;
  m += `<circle cx="${f(x)}" cy="${f(tip - 0.2 * s)}" r="${f(Math.max(0.8, 0.95 * s))}" fill="${A.gold}"/>`;
  if (t.flag) m += `<path d="M${f(x)} ${f(tip - 4.6 * s)} Q${f(x + 3 * s)} ${f(tip - 5 * s)} ${f(x + 6.4 * s)} ${f(tip - 3.3 * s)} Q${f(x + 3 * s)} ${f(tip - 3 * s)} ${f(x)} ${f(tip - 2.2 * s)} Z" fill="${A.roof}"/>`;
  return m;
}

/* The lit windows of the castle, in window points: what the scene's slow glow sits over. */
export function windows(w: number, h: number): { x: number; y: number; r: number }[] {
  const fr = frame(w, h);
  return windowsUnits().map(([x, y, ww, wh]) => ({ x: fr.cx + x * fr.s, y: fr.foot - (y + wh / 2) * fr.s, r: Math.max(ww, wh) * fr.s }));
}

function castle(fr: Frame): string {
  const { cx, foot, s } = fr;
  const X = (u: number) => cx + u * s;
  const Y = (u: number) => foot - u * s;
  let m = "";
  for (const t of BACK) m += tower(t, cx, foot, s);

  /* The keep: a tall hall with a steep roof between the towers. */
  m += `<rect x="${f(X(-24))}" y="${f(Y(44))}" width="${f(50 * s)}" height="${f(44 * s + 2)}" fill="url(#princessWall)"/>`;
  m += `<path d="M${f(X(-25.5))} ${f(Y(44))} L${f(X(-19))} ${f(Y(53))} L${f(X(21))} ${f(Y(53))} L${f(X(27.5))} ${f(Y(44))} Z" fill="url(#princessRoof)" opacity="0.85"/>`;
  m += `<rect x="${f(X(-24))}" y="${f(Y(44))}" width="${f(50 * s)}" height="${f(2 * s)}" fill="${A.shade}" opacity="0.6"/>`;

  for (const t of FRONT.slice(0, 3)) m += tower(t, cx, foot, s);

  /* The curtain wall with its battlements, and the outer towers standing in it. */
  let wall = `M${f(X(-41))} ${f(Y(-1))} L${f(X(-41))} ${f(Y(22))}`;
  const n = 21;
  const step = 84 / n;
  for (let i = 0; i < n; i++) {
    const a = -41 + i * step;
    const up = i % 2 === 0;
    wall += ` L${f(X(a))} ${f(Y(up ? 24.6 : 22))} L${f(X(a + step))} ${f(Y(up ? 24.6 : 22))}`;
  }
  wall += ` L${f(X(43))} ${f(Y(-1))} Z`;
  m += `<path d="${wall}" fill="url(#princessCurtain)"/>`;
  m += `<rect x="${f(X(-41))}" y="${f(Y(20.4))}" width="${f(84 * s)}" height="${f(0.9 * s)}" fill="${A.shade}" opacity="0.7"/>`;
  for (const t of FRONT.slice(3)) m += tower(t, cx, foot, s);

  /* The gatehouse: two slim turrets and the arch between them. */
  m += `<rect x="${f(X(-6.5))}" y="${f(Y(30))}" width="${f(17 * s)}" height="${f(31 * s)}" fill="url(#princessWall)"/>`;
  m += `<path d="M${f(X(-8))} ${f(Y(30))} L${f(X(2))} ${f(Y(39))} L${f(X(12))} ${f(Y(30))} Z" fill="url(#princessRoof)"/>`;
  m += arched(X(2), Y(-1), 7.4 * s, 17 * s, A.roofDeep, 0.85);
  m += arched(X(2), Y(-1), 5.2 * s, 14.6 * s, A.window, 0.5);
  m += `<circle cx="${f(X(2))}" cy="${f(Y(24.5))}" r="${f(1.7 * s)}" fill="${A.window}"/>`;

  /* Windows: a soft glow, then the light itself. */
  for (const [x, y, ww, wh] of windowsUnits()) {
    m += `<circle cx="${f(X(x))}" cy="${f(Y(y + wh / 2))}" r="${f(Math.max(ww, wh) * 0.95 * s)}" fill="url(#princessGlow)"/>`;
    m += arched(X(x), Y(y), ww * s, wh * s, A.window);
  }
  return m;
}

const CASTLE_DEFS = `<linearGradient id="princessWall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${A.wall}"/><stop offset="0.42" stop-color="${A.wall}"/><stop offset="1" stop-color="${A.shade}"/></linearGradient>
<linearGradient id="princessCurtain" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.wall}"/><stop offset="1" stop-color="${A.shade}"/></linearGradient>
<linearGradient id="princessRoof" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${A.roof}"/><stop offset="0.45" stop-color="${A.roof}"/><stop offset="1" stop-color="${A.roofDeep}"/></linearGradient>
<radialGradient id="princessGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${A.window}" stop-opacity="0.6"/><stop offset="1" stop-color="${A.window}" stop-opacity="0"/></radialGradient>
`;
/* The castle by itself, its foot at (cx, foot), s points to a unit: for the gift's garden (src/gift/art/garden). */
export const castleAt = (cx: number, foot: number, s: number): string => `<defs>${CASTLE_DEFS}</defs>${castle({ w: 0, h: 0, base: 0, band: 0, cx, s, foot })}`;

/* ---------- The whole picture ---------- */

export function scenery(w: number, h: number): string {
  const fr = frame(w, h);
  const { base, band, cx, s, foot } = fr;
  const u = Math.min(w, h * 0.5) / 100;

  const defs = `<defs>
${CASTLE_DEFS}<radialGradient id="princessSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${A.sparkle}" stop-opacity="0.95"/><stop offset="0.45" stop-color="${A.sparkle}" stop-opacity="0.4"/><stop offset="1" stop-color="${A.sparkle}" stop-opacity="0"/></radialGradient>
<linearGradient id="princessFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.far}"/><stop offset="0.5" stop-color="${A.haze}"/></linearGradient>
<linearGradient id="princessHill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.hill}"/><stop offset="0.6" stop-color="${A.far}"/></linearGradient>
<linearGradient id="princessNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.near}"/><stop offset="1" stop-color="${A.front}"/></linearGradient>
<linearGradient id="princessRoad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.wall}" stop-opacity="0.85"/><stop offset="1" stop-color="${A.wall}" stop-opacity="0.3"/></linearGradient>
<linearGradient id="princessCloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.cloud}" stop-opacity="0.95"/><stop offset="1" stop-color="${A.cloud}" stop-opacity="0.2"/></linearGradient>
</defs>`;

  let m = defs;

  /* The top corners: a few clouds and glints, clear of the middle. */
  m += cloud(w * 0.1, h * 0.062, 15 * u * 0.62, "url(#princessCloud)", 0.75);
  m += cloud(w * 0.93, h * 0.098, 12 * u * 0.62, "url(#princessCloud)", 0.6);
  m += cloud(w * 0.73, h * 0.04, 7 * u * 0.62, "url(#princessCloud)", 0.45);
  m += glint(w * 0.3, h * 0.05, 2.4 * u, A.sparkle, 0.8);
  m += glint(w * 0.56, h * 0.085, 1.5 * u, A.sparkle, 0.7);
  m += glint(w * 0.86, h * 0.035, 1.8 * u, A.sparkle, 0.75);

  /* The sun going down behind the castle, and streaks of cloud lit by it. */
  const sunR = Math.min(w * 0.62, band * 0.95);
  m += `<circle cx="${f(cx - 8 * s)}" cy="${f(foot - 30 * s)}" r="${f(sunR)}" fill="url(#princessSun)"/>`;
  m += streak(w * 0.17, base - band * 0.78, w * 0.46, band * 0.035, A.cloud, 0.6);
  m += streak(w * 0.3, base - band * 0.66, w * 0.3, band * 0.024, A.cloud, 0.5);
  m += streak(w * 0.97, base - band * 0.84, w * 0.3, band * 0.028, A.cloud, 0.5);

  /* Pale mountains a long way off, then the far ridge, each paling into the haze below it. */
  m += ridge(fr, (x) => base - band * (0.5 + 0.1 * Math.sin((x / w) * 3.1 + 4.4) + 0.05 * Math.sin((x / w) * 7.7 + 0.3) - 0.16 * Math.exp(-(((x - cx) / (w * 0.3)) ** 2))), "url(#princessFar)", 0.45);
  m += ridge(fr, (x) => far(x, fr), "url(#princessFar)", 0.9);

  /* The castle hill. */
  m += ridge(fr, (x) => mid(x, fr), "url(#princessHill)");
  m += castle(fr);
  /* The hill again over the castle's foot, so it stands in the ground. */
  m += ridge(fr, (x) => mid(x, fr) + 4.5 * s + Math.abs(x - cx) * 0.02, "url(#princessHill)");

  /* The road winding down from the gate. */
  const gx = cx + 2 * s;
  const gy = foot + 1.5 * s;
  const ex = w * 0.3;
  const ey = base + 6;
  m += `<path d="M${f(gx - 2.2 * s)} ${f(gy)} C${f(gx - 0.2 * w)} ${f(gy + band * 0.07)} ${f(gx + 0.1 * w)} ${f(gy + band * 0.17)} ${f(ex - w * 0.05)} ${f(ey)} L${f(ex + w * 0.09)} ${f(ey)} C${f(gx + 0.19 * w)} ${f(gy + band * 0.16)} ${f(gx - 0.12 * w)} ${f(gy + band * 0.06)} ${f(gx + 2.2 * s)} ${f(gy)} Z" fill="url(#princessRoad)"/>`;

  /* Slim trees on the castle hill, smaller the further off. */
  const trees: [number, number][] = [
    [0.05, 1],
    [0.11, 1.25],
    [0.16, 0.9],
    [0.27, 0.75],
    [0.31, 0.95],
    [0.9, 0.8],
    [0.95, 1.15],
  ];
  /* And a few close by the walls, either side. */
  for (const [dx, k] of [
    [-58, 1.1],
    [-51, 0.8],
    [54, 0.9],
    [61, 1.2],
  ] as const) m += tree(cx + dx * s, mid(cx + dx * s, fr) + 5 * s, band * 0.075 * k, A.tree, 0.7);
  for (const [t, k] of trees) m += tree(w * t, mid(w * t, fr) + 5 * s, band * 0.085 * k, A.tree, 0.8);

  /* The near ridge, and a darker fold at the foot. */
  m += ridge(fr, (x) => near(x, fr), "url(#princessNear)");
  const firs: [number, number][] = [
    [0.72, 1.15],
    [0.78, 1.5],
    [0.84, 1.1],
    [0.02, 1.3],
  ];
  for (const [t, k] of firs) m += tree(w * t, near(w * t, fr) + 3, band * 0.1 * k, A.front, 0.95);
  m += ridge(fr, (x) => base + 14 - band * 0.05 * Math.sin((x / w) * 4 + 0.5), A.front, 0.9);
  return m;
}

/* The crown that settles at the end of the celebration, drawn in a box of `size`: gold, five points, a jewel at the brow. */
export function crown(size: number): string {
  const k = size / 100;
  const P = (x: number, y: number) => `${f(x * k)} ${f(y * k)}`;
  const tips: [number, number][] = [
    [14, 34],
    [31, 26],
    [50, 16],
    [69, 26],
    [86, 34],
  ];
  let m = `<defs><linearGradient id="princessCrown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.sparkle}"/><stop offset="0.45" stop-color="${A.gold}"/><stop offset="1" stop-color="${A.goldDeep}"/></linearGradient>
<radialGradient id="princessCrownGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${A.sparkle}" stop-opacity="0.8"/><stop offset="1" stop-color="${A.sparkle}" stop-opacity="0"/></radialGradient></defs>`;
  m += `<circle cx="${f(50 * k)}" cy="${f(50 * k)}" r="${f(50 * k)}" fill="url(#princessCrownGlow)"/>`;
  /* The points, each curving up to its tip. */
  m += `<path d="M${P(18, 68)} L${P(14, 34)} Q${P(22, 50)} ${P(31, 54)} Q${P(33, 38)} ${P(31, 26)} Q${P(38, 46)} ${P(42, 50)} Q${P(48, 34)} ${P(50, 16)} Q${P(52, 34)} ${P(58, 50)} Q${P(62, 46)} ${P(69, 26)} Q${P(67, 38)} ${P(69, 54)} Q${P(78, 50)} ${P(86, 34)} L${P(82, 68)} Z" fill="url(#princessCrown)" stroke="${A.goldDeep}" stroke-width="${f(0.6 * k)}" stroke-linejoin="round"/>`;
  /* The band. */
  m += `<rect x="${f(17 * k)}" y="${f(66 * k)}" width="${f(66 * k)}" height="${f(10 * k)}" rx="${f(2.4 * k)}" fill="url(#princessCrown)" stroke="${A.goldDeep}" stroke-width="${f(0.6 * k)}"/>`;
  for (const [x, y] of tips) m += `<circle cx="${f(x * k)}" cy="${f(y * k)}" r="${f(2.3 * k)}" fill="${A.sparkle}" stroke="${A.goldDeep}" stroke-width="${f(0.6 * k)}"/>`;
  m += `<circle cx="${f(50 * k)}" cy="${f(71 * k)}" r="${f(2.4 * k)}" fill="${A.gem}"/>`;
  for (const x of [32, 68]) m += `<circle cx="${f(x * k)}" cy="${f(71 * k)}" r="${f(1.5 * k)}" fill="${A.petalDeep}"/>`;
  return m;
}
