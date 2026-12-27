import { SCENE_ART } from "../../theme/tokens";

/*
  Jade mountains: the still scenery, as SVG markup for a w by h window. Pure:
  no React, no colours of its own (SCENE_ART.jade in theme/tokens).

  A soft ink wash painting of the karst country of southern China. Back to
  front: a pale sun high on the left, three ranges of tall rounded limestone
  peaks, each darker at its crown and dissolving into mist at its foot, then
  the valley floor with a river winding out of the mist toward us. On the
  right bank stands a mosque in the Chinese manner, after the Great Mosque of
  Xi'an: a three storey tower with sweeping upturned eaves and green tiled
  roofs, a long hall beside it, among round trees. Bamboo at the left edge,
  and a branch of plum blossom reaching in from the top right corner.
  Everything keeps below 55% of the height but the sun and the branch.

  The mist that slides between the ranges and the sun breaking through are
  separate layers (mist, sunburst), so the scene can move them.
*/
const C = SCENE_ART.jade;

const n = (v: number) => String(Math.round(v * 10) / 10);

/* The tower's height, in its own units, from the foot of its terrace to the tip of its finial. */
export const TOWER = 40;

/* Where the mosque stands: its unit, the tower's middle and the line of its foot. */
export function layout(w: number, h: number) {
  const u = Math.min(w * 0.0105, h * 0.0048);
  return { u, px: w * 0.8, by: h * 0.815 };
}

/* The sun, high on the left. */
export function sunAt(w: number, h: number) {
  return { x: w * 0.24, y: h * 0.13, r: Math.min(w * 0.075, h * 0.036) };
}

/* The stretch of river the raft drifts down: a quadratic curve, start, bend and end, in pixels. */
export function raftPath(w: number, h: number) {
  return { x0: w * 0.44, y0: h * 0.822, x1: w * 0.29, y1: h * 0.85, x2: w * 0.33, y2: h * 0.912 };
}

/* ---------- Mountains ---------- */

type Peak = readonly [at: number, tall: number, wide: number];

/*
  A range of karst peaks. Each peak is its own tall round topped pillar, its
  crown in deeper ink, paling into mist toward its foot; the taller stand
  behind, the lower in front. A band of mist then rises over the feet of the
  whole range and hides everything below it.
*/
function range(id: string, w: number, h: number, peaks: readonly Peak[], base: number, color: string, crown: string, edge: string): string {
  const defs =
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${crown}"/><stop offset="0.18" stop-color="${color}"/><stop offset="0.55" stop-color="${color}" stop-opacity="0.8"/><stop offset="1" stop-color="${C.mist}"/></linearGradient>` +
    `<linearGradient id="${id}Foot" gradientUnits="userSpaceOnUse" x1="0" y1="${n((base - 0.035) * h)}" x2="0" y2="${n((base + 0.004) * h)}"><stop offset="0" stop-color="${C.mist}" stop-opacity="0"/><stop offset="1" stop-color="${C.mist}"/></linearGradient></defs>`;
  const foot = base + 0.02;
  const sw = n(Math.max(0.8, w * 0.0026));
  let out = "";
  [...peaks]
    .sort((a, b) => b[1] - a[1])
    .forEach(([at, tall, wide]) => {
      const steps = 30;
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const x = -2.1 + (i / steps) * 4.2;
        const y = foot - (tall + 0.02) * Math.exp(-Math.pow(Math.abs(x), 3));
        pts.push(`${n((at + x * wide) * w)} ${n(y * h)}`);
      }
      const line = `M${pts.join("L")}`;
      out += `<path d="${line}Z" fill="url(#${id})"/>`;
      /* The lit flank: a paler wash down the left side, as the brush leaves paper showing. */
      const lit: string[] = [];
      for (let i = 0; i <= 12; i++) {
        const x = -1.25 + (i / 12) * 1.05;
        const y = foot - (tall + 0.02) * Math.exp(-Math.pow(Math.abs(x), 3)) + 0.012 + 0.03 * (1 - Math.abs(x) / 1.25) * 0;
        lit.push(`${n((at + x * wide * 0.92 + wide * 0.08) * w)} ${n((y + 0.01) * h)}`);
      }
      out += `<path d="M${lit.join("L")}L${n((at - wide * 0.1) * w)} ${n(foot * h)}L${n((at - wide * 1.1) * w)} ${n(foot * h)}Z" fill="${C.mist}" opacity="0.22"/>`;
      /* A fine ink line over the crown, as a brush would leave. */
      out += `<path d="M${pts.slice(6, 25).join("L")}" fill="none" stroke="${edge}" stroke-width="${sw}" stroke-opacity="0.4" stroke-linejoin="round" stroke-linecap="round"/>`;
    });
  return defs + out + `<rect x="0" y="${n((base - 0.035) * h)}" width="${n(w)}" height="${n((1.035 - base) * h)}" fill="url(#${id}Foot)"/>`;
}

/* Soft brush texture on the near peaks: a few long faint strokes down their faces, following their curve. */
function strokes(w: number, h: number, peaks: readonly Peak[], base: number): string {
  let out = "";
  peaks.forEach(([at, tall, wide], i) => {
    for (let k = -1; k <= 1; k++) {
      const x = (at + k * wide * 0.32) * w;
      const y0 = (base - tall * (0.86 - Math.abs(k) * 0.2)) * h;
      const y1 = (base - tall * 0.25) * h;
      const bend = k * wide * w * 0.18 + ((i * 7) % 3) - 1;
      out += `<path d="M${n(x)} ${n(y0)}Q${n(x + bend)} ${n((y0 + y1) / 2)} ${n(x + bend * 1.6)} ${n(y1)}" fill="none" stroke="${C.peakDeep}" stroke-width="${n(w * 0.004)}" stroke-opacity="0.16" stroke-linecap="round"/>`;
    }
  });
  return out;
}

/* A still veil of mist lying along a line, made of long soft ellipses. */
function veil(w: number, y: number, h: number, thick: number, opacity: number, seed: number, from = 0, span = 1): string {
  let out = "";
  for (let i = 0; i < 4; i++) {
    const cx = (from + span * ((i * 0.31 + seed) % 1)) * w;
    out += `<ellipse cx="${n(cx)}" cy="${n((y + ((i * 0.37 + seed) % 1) * 0.012) * h)}" rx="${n(w * (0.26 + ((i * 0.23 + seed) % 1) * 0.16))}" ry="${n(thick * h)}" fill="url(#jadeVeil)" opacity="${opacity}"/>`;
  }
  return out;
}

/* Low green knolls along the far edge of the valley floor, rising out of the mist. */
function knolls(w: number, h: number): string {
  const steps = 48;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = 0.772 - 0.012 * Math.pow(Math.max(0, Math.sin(t * 9.4 + 0.6)), 2) - 0.008 * Math.pow(Math.max(0, Math.sin(t * 17 + 2)), 2);
    pts.push(`${n(t * w)} ${n(y * h)}`);
  }
  return (
    `<defs><linearGradient id="jadeKnoll" gradientUnits="userSpaceOnUse" x1="0" y1="${n(h * 0.75)}" x2="0" y2="${n(h * 0.8)}"><stop offset="0" stop-color="${C.groundMid}"/><stop offset="1" stop-color="${C.ground}" stop-opacity="0"/></linearGradient></defs>` +
    `<path d="M${pts.join("L")}L${n(w)} ${n(h * 0.8)}L0 ${n(h * 0.8)}Z" fill="url(#jadeKnoll)"/>`
  );
}

/* ---------- The river ---------- */

type P = { x: number; y: number };

/* A Catmull-Rom curve through the points, sampled. */
function spline(pts: P[], per: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < per; s++) {
      const t = s / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function river(w: number, h: number): string {
  const r = raftPath(w, h);
  const mid = (a: number, b: number, c: number) => 0.25 * a + 0.5 * b + 0.25 * c;
  const line = spline(
    [
      { x: w * 0.36, y: h * 0.742 },
      { x: w * 0.45, y: h * 0.765 },
      { x: w * 0.49, y: h * 0.792 },
      { x: r.x0, y: r.y0 },
      { x: mid(r.x0, r.x1, r.x2), y: mid(r.y0, r.y1, r.y2) },
      { x: r.x2, y: r.y2 },
      { x: w * 0.4, y: h * 0.97 },
      { x: w * 0.52, y: h * 1.04 },
    ],
    10,
  );
  /* Narrow in the distance, opening wide toward us. */
  const half = (y: number) => w * (0.006 + Math.pow(Math.max(0, (y / h - 0.742) / 0.3), 1.25) * 0.26);
  const left = line.map((p) => `${n(p.x - half(p.y))} ${n(p.y)}`);
  const right = line.map((p) => `${n(p.x + half(p.y))} ${n(p.y)}`).reverse();
  const body = `M${left.join("L")}L${right.join("L")}Z`;
  const bankL = line.map((p) => `${n(p.x - half(p.y) - w * 0.008)} ${n(p.y + h * 0.002)}`);
  const bankR = line.map((p) => `${n(p.x + half(p.y) + w * 0.008)} ${n(p.y + h * 0.002)}`).reverse();
  const bank = `M${bankL.join("L")}L${bankR.join("L")}Z`;
  /* Long faint ripples across the water, wider as they come near. */
  let ripples = "";
  for (let i = 3; i < line.length - 4; i += 3) {
    const p = line[i];
    const hw = half(p.y);
    const len = hw * (0.35 + ((i * 7) % 5) * 0.08);
    const dx = ((i * 13) % 7) / 7 - 0.5;
    ripples += `<path d="M${n(p.x + dx * hw - len / 2)} ${n(p.y)}H${n(p.x + dx * hw + len / 2)}" stroke="${C.ripple}" stroke-width="${n(Math.max(0.7, hw * 0.035))}" stroke-linecap="round" opacity="0.85"/>`;
  }
  return `<path d="${bank}" fill="${C.waterDeep}" opacity="0.7"/><path d="${body}" fill="url(#jadeWater)"/>` + ripples;
}

/* ---------- Trees and bamboo ---------- */

/* A round tree, as a painter dabs it: a thin trunk and a crown of overlapping soft masses, lit from the upper left. */
function tree(x: number, base: number, size: number, seed: number, far = false): string {
  const trunk = `<path d="M${n(x - size * 0.05)} ${n(base)}Q${n(x - size * 0.02)} ${n(base - size * 0.5)} ${n(x + size * 0.03)} ${n(base - size * 0.8)}L${n(x + size * 0.07)} ${n(base - size * 0.78)}Q${n(x + size * 0.04)} ${n(base - size * 0.45)} ${n(x + size * 0.05)} ${n(base)}Z" fill="${C.trunk}"/>`;
  const tones = far ? [C.treeLight, C.tree, C.treeLight] : [C.treeDeep, C.tree, C.treeLight];
  let crown = "";
  const blobs = [
    [0.0, -1.0, 0.5, 0.36, 0],
    [-0.32, -0.88, 0.34, 0.26, 0],
    [0.34, -0.86, 0.36, 0.27, 0],
    [-0.12, -1.2, 0.34, 0.25, 1],
    [0.2, -1.12, 0.3, 0.22, 1],
    [-0.22, -1.3, 0.2, 0.15, 2],
    [0.06, -1.38, 0.2, 0.14, 2],
  ] as const;
  blobs.forEach(([dx, dy, rx, ry, tone], i) => {
    const j = ((seed * 7 + i * 3) % 5) * 0.03;
    crown += `<ellipse cx="${n(x + (dx + j) * size)}" cy="${n(base + dy * size)}" rx="${n(rx * size)}" ry="${n(ry * size)}" fill="${tones[tone]}" opacity="${far ? 0.75 : 0.95}"/>`;
  });
  return trunk + crown;
}

/* A stalk of bamboo: jointed, leaning a little, with a few narrow leaves hanging from its joints. */
function bamboo(x: number, base: number, tall: number, lean: number, seed: number, deep: boolean): string {
  const stem = deep ? C.bambooDeep : C.bamboo;
  const wid = tall * 0.022;
  const top = { x: x + lean * tall, y: base - tall };
  let out = `<path d="M${n(x)} ${n(base)}L${n(top.x)} ${n(top.y)}" stroke="${stem}" stroke-width="${n(wid)}" stroke-linecap="round"/>`;
  const joints = 6;
  for (let i = 1; i < joints; i++) {
    const t = i / joints;
    const jx = x + lean * tall * t;
    const jy = base - tall * t;
    out += `<path d="M${n(jx - wid * 0.8)} ${n(jy)}H${n(jx + wid * 0.8)}" stroke="${C.ink}" stroke-width="${n(wid * 0.35)}" stroke-opacity="0.5"/>`;
    if (i >= 3) {
      for (let k = 0; k < 3; k++) {
        const s = (i + k + seed) % 2 ? 1 : -1;
        const len = tall * (0.1 + ((i * 3 + k * 5 + seed) % 4) * 0.018);
        const ang = s > 0 ? 0.45 + k * 0.3 : Math.PI - 0.45 - k * 0.3;
        const ex = jx + Math.cos(ang) * len;
        const ey = jy + Math.sin(ang) * len;
        const nx = -Math.sin(ang) * len * 0.13;
        const ny = Math.cos(ang) * len * 0.13;
        const mx = (jx + ex) / 2;
        const my = (jy + ey) / 2;
        out += `<path d="M${n(jx)} ${n(jy)}Q${n(mx + nx)} ${n(my + ny)} ${n(ex)} ${n(ey)}Q${n(mx - nx)} ${n(my - ny)} ${n(jx)} ${n(jy)}Z" fill="${(k + i) % 2 ? C.bamboo : C.bambooDeep}"/>`;
      }
    }
  }
  return out;
}

/* ---------- The mosque ---------- */

/* A sweeping Chinese roof: a level eave whose ends turn up, concave slopes, and a ridge. y is the eave line, hw half its span, hh its height. */
function roof(cx: number, y: number, hw: number, hh: number, u: number, peaked: boolean): string {
  const tip = y - hh * 0.42;
  const ridgeHalf = peaked ? 0 : hw * 0.34;
  const d =
    `M${n(cx - hw)} ${n(tip)}Q${n(cx - hw * 0.86)} ${n(y + hh * 0.02)} ${n(cx - hw * 0.62)} ${n(y)}L${n(cx + hw * 0.62)} ${n(y)}` +
    `Q${n(cx + hw * 0.86)} ${n(y + hh * 0.02)} ${n(cx + hw)} ${n(tip)}Q${n(cx + hw * 0.58)} ${n(y - hh * 0.38)} ${n(cx + ridgeHalf + hw * 0.05)} ${n(y - hh)}` +
    `L${n(cx - ridgeHalf - hw * 0.05)} ${n(y - hh)}Q${n(cx - hw * 0.58)} ${n(y - hh * 0.38)} ${n(cx - hw)} ${n(tip)}Z`;
  let out = `<path d="${d}" fill="url(#jadeRoof)"/>`;
  /* Rows of tiles: faint lines running down the slope. */
  const rows = Math.max(5, Math.round(hw / u / 1.4));
  for (let i = 1; i < rows; i++) {
    const t = i / rows - 0.5;
    const topX = cx + t * 2 * (ridgeHalf + hw * 0.05);
    const botX = cx + t * 2 * hw * 0.62;
    out += `<path d="M${n(topX)} ${n(y - hh + u * 0.3)}L${n(botX)} ${n(y - u * 0.2)}" stroke="${C.roofDeep}" stroke-width="${n(u * 0.18)}" stroke-opacity="0.45"/>`;
  }
  /* The lit edge of the eave and its shadow below. */
  out += `<path d="M${n(cx - hw)} ${n(tip)}Q${n(cx - hw * 0.86)} ${n(y + hh * 0.02)} ${n(cx - hw * 0.62)} ${n(y)}L${n(cx + hw * 0.62)} ${n(y)}Q${n(cx + hw * 0.86)} ${n(y + hh * 0.02)} ${n(cx + hw)} ${n(tip)}" fill="none" stroke="${C.roofLight}" stroke-width="${n(u * 0.45)}" stroke-linecap="round"/>`;
  out += `<rect x="${n(cx - hw * 0.62)}" y="${n(y + u * 0.15)}" width="${n(hw * 1.24)}" height="${n(u * 0.7)}" fill="${C.eave}" opacity="0.55"/>`;
  /* The ridge, its ends curling up. */
  if (!peaked) {
    const r0 = cx - ridgeHalf - hw * 0.05;
    const r1 = cx + ridgeHalf + hw * 0.05;
    out += `<path d="M${n(r0 - u * 0.8)} ${n(y - hh - u * 1.1)}Q${n(r0)} ${n(y - hh - u * 0.2)} ${n(r0 + u)} ${n(y - hh - u * 0.3)}L${n(r1 - u)} ${n(y - hh - u * 0.3)}Q${n(r1)} ${n(y - hh - u * 0.2)} ${n(r1 + u * 0.8)} ${n(y - hh - u * 1.1)}" fill="none" stroke="${C.roofDeep}" stroke-width="${n(u * 0.7)}" stroke-linecap="round"/>`;
  }
  return out;
}

/* A storey: pale walls between vermilion pillars, a rail of vermilion along its foot. */
function storey(cx: number, foot: number, hw: number, tall: number, u: number, posts: number, door: boolean): string {
  let out = `<rect x="${n(cx - hw)}" y="${n(foot - tall)}" width="${n(hw * 2)}" height="${n(tall)}" fill="url(#jadeWall)"/>`;
  for (let i = 0; i < posts; i++) {
    const x = cx - hw + (hw * 2 * i) / (posts - 1);
    out += `<rect x="${n(x - u * 0.4)}" y="${n(foot - tall)}" width="${n(u * 0.8)}" height="${n(tall)}" fill="${C.pillar}"/>`;
  }
  /* Lattice windows between the posts, dark behind their screens. */
  for (let i = 0; i < posts - 1; i++) {
    const x0 = cx - hw + (hw * 2 * i) / (posts - 1);
    const x1 = cx - hw + (hw * 2 * (i + 1)) / (posts - 1);
    const mid = (x0 + x1) / 2;
    const isDoor = door && Math.abs(mid - cx) < (x1 - x0) / 2;
    const ww = (x1 - x0) * (isDoor ? 0.62 : 0.5);
    const wh = tall * (isDoor ? 0.7 : 0.42);
    const top = isDoor ? foot - wh : foot - tall * 0.72;
    out += `<rect x="${n(mid - ww / 2)}" y="${n(top)}" width="${n(ww)}" height="${n(wh)}" fill="${C.eave}" opacity="${isDoor ? 0.75 : 0.45}"/>`;
  }
  out += `<rect x="${n(cx - hw - u * 0.4)}" y="${n(foot - tall * 0.12)}" width="${n(hw * 2 + u * 0.8)}" height="${n(tall * 0.12)}" fill="${C.pillar}" opacity="0.85"/>`;
  return out;
}

function mosque(w: number, h: number): string {
  const { u, px, by } = layout(w, h);
  let out = "";
  /* The long prayer hall to the left of the tower, lower and wider, half behind the trees. */
  const hx = px - 17 * u;
  out += `<rect x="${n(hx - 16 * u)}" y="${n(by - 2 * u)}" width="${n(32 * u)}" height="${n(2 * u)}" fill="${C.stone}"/>`;
  out += storey(hx, by - 2 * u, 13 * u, 6.5 * u, u, 6, true);
  out += roof(hx, by - 8.5 * u, 17 * u, 6 * u, u, false);
  /* The tower: a terrace, then three storeys, each roof smaller, the last drawn to a point. */
  out += `<rect x="${n(px - 12 * u)}" y="${n(by - 3 * u)}" width="${n(24 * u)}" height="${n(3 * u)}" fill="${C.stone}"/>`;
  out += `<rect x="${n(px - 12 * u)}" y="${n(by - 0.8 * u)}" width="${n(24 * u)}" height="${n(0.8 * u)}" fill="${C.wallShade}"/>`;
  let foot = by - 3 * u;
  out += storey(px, foot, 8 * u, 8 * u, u, 4, true);
  foot -= 8 * u;
  out += roof(px, foot, 13 * u, 4.6 * u, u, false);
  foot -= 4.6 * u;
  out += storey(px, foot + 0.6 * u, 5.6 * u, 5.4 * u, u, 4, false);
  foot -= 4.8 * u;
  out += roof(px, foot, 10 * u, 4 * u, u, false);
  foot -= 4 * u;
  out += storey(px, foot + 0.6 * u, 3.8 * u, 4.4 * u, u, 3, false);
  foot -= 3.8 * u;
  out += roof(px, foot, 7.6 * u, 6.6 * u, u, true);
  foot -= 6.6 * u;
  /* The finial: a slender rod and a small gilded knob. */
  out += `<path d="M${n(px)} ${n(foot + u)}V${n(foot - 2.6 * u)}" stroke="${C.gold}" stroke-width="${n(u * 0.5)}" stroke-linecap="round"/>`;
  out += `<circle cx="${n(px)}" cy="${n(foot - 1.4 * u)}" r="${n(u * 0.75)}" fill="${C.gold}"/>`;
  /* A low courtyard wall running off to the right. */
  out += `<rect x="${n(px + 12 * u)}" y="${n(by - 3.6 * u)}" width="${n(w)}" height="${n(3.6 * u)}" fill="${C.wall}"/>`;
  out += `<rect x="${n(px + 12 * u)}" y="${n(by - 4.4 * u)}" width="${n(w)}" height="${n(1 * u)}" fill="${C.roof}"/>`;
  return out;
}

/* ---------- The plum branch ---------- */

/* A five petalled plum flower, round petals about a deep heart with a few stamens. */
function plum(x: number, y: number, r: number, turn: number, open: number): string {
  let out = "";
  for (let i = 0; i < 5; i++) {
    const a = turn + (i * Math.PI * 2) / 5;
    out += `<circle cx="${n(x + Math.cos(a) * r * 0.55 * open)}" cy="${n(y + Math.sin(a) * r * 0.55 * open)}" r="${n(r * 0.52)}" fill="${i % 2 ? C.blossom : C.petal}"/>`;
  }
  out += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.3)}" fill="${C.blossomDeep}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.15)}" fill="${C.heart}"/>`;
  for (let i = 0; i < 5; i++) {
    const a = turn + 0.6 + (i * Math.PI * 2) / 5;
    out += `<circle cx="${n(x + Math.cos(a) * r * 0.36)}" cy="${n(y + Math.sin(a) * r * 0.36)}" r="${n(r * 0.06)}" fill="${C.stamen}"/>`;
  }
  return out;
}

const bud = (x: number, y: number, r: number) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${C.blossomDeep}"/><circle cx="${n(x - r * 0.3)}" cy="${n(y - r * 0.3)}" r="${n(r * 0.45)}" fill="${C.blossom}" opacity="0.8"/>`;

function branch(w: number, h: number): string {
  const s = Math.min(w / 393, h / 760);
  const P = (x: number, y: number) => ({ x: x * w, y: y * h });
  /* Plum wood grows in sharp angles: each limb a run of straight pieces, thick at the corner, fine at the tips. */
  const limbs: { pts: P[]; w0: number; w1: number }[] = [
    { pts: [P(1.04, 0.02), P(0.9, 0.062), P(0.8, 0.05), P(0.69, 0.088), P(0.6, 0.082)], w0: 10, w1: 2.4 },
    { pts: [P(0.9, 0.062), P(0.94, 0.11), P(0.91, 0.16), P(0.935, 0.2)], w0: 5, w1: 1.4 },
    { pts: [P(0.8, 0.05), P(0.76, 0.02), P(0.71, 0.008)], w0: 4, w1: 1.2 },
    { pts: [P(0.69, 0.088), P(0.67, 0.125), P(0.7, 0.15)], w0: 3.4, w1: 1 },
  ];
  let wood = "";
  for (const { pts, w0, w1 } of limbs) {
    for (let i = 0; i < pts.length - 1; i++) {
      const t = i / (pts.length - 1);
      const sw = (w0 + (w1 - w0) * t) * s;
      wood += `<path d="M${n(pts[i].x)} ${n(pts[i].y)}L${n(pts[i + 1].x)} ${n(pts[i + 1].y)}" stroke="${i === 0 && w0 > 5 ? C.branch : C.twig}" stroke-width="${n(sw)}" stroke-linecap="round"/>`;
    }
  }
  /* A few dark knots and moss dots along the old wood. */
  for (const [x, y] of [
    [0.95, 0.045],
    [0.84, 0.056],
    [0.74, 0.07],
  ] as const) {
    wood += `<ellipse cx="${n(x * w)}" cy="${n(y * h)}" rx="${n(2.6 * s)}" ry="${n(1.6 * s)}" fill="${C.ink}" opacity="0.7"/>`;
  }
  const r = 10 * s;
  const flowers = [
    [0.865, 0.064, 1, 0.2, 1],
    [0.78, 0.046, 0.9, 1.1, 1],
    [0.72, 0.078, 0.85, 0.5, 1],
    [0.635, 0.087, 0.8, 0.9, 0.9],
    [0.935, 0.12, 0.95, 0.4, 1],
    [0.915, 0.165, 0.8, 1.4, 0.9],
    [0.675, 0.13, 0.8, 0.1, 0.9],
    [0.745, 0.026, 0.75, 0.7, 0.85],
    [0.965, 0.045, 0.85, 1.0, 1],
  ] as const;
  const fl = flowers.map(([x, y, k, turn, open]) => plum(x * w, y * h, r * k, turn, open)).join("");
  const buds = (
    [
      [0.605, 0.078, 0.36],
      [0.7, 0.012, 0.32],
      [0.94, 0.2, 0.34],
      [0.7, 0.152, 0.3],
      [0.83, 0.058, 0.3],
    ] as const
  )
    .map(([x, y, k]) => bud(x * w, y * h, r * k))
    .join("");
  return wood + fl + buds;
}

/* ---------- The whole picture ---------- */

const FAR: readonly Peak[] = [
  [0.03, 0.075, 0.05],
  [0.16, 0.055, 0.045],
  [0.29, 0.085, 0.05],
  [0.42, 0.06, 0.045],
  [0.55, 0.08, 0.05],
  [0.67, 0.055, 0.04],
  [0.79, 0.085, 0.05],
  [0.92, 0.065, 0.045],
];
const MID: readonly Peak[] = [
  [0.0, 0.12, 0.06],
  [0.12, 0.09, 0.055],
  [0.235, 0.065, 0.05],
  [0.36, 0.08, 0.05],
  [0.49, 0.055, 0.045],
  [0.63, 0.075, 0.05],
  [0.75, 0.105, 0.055],
  [0.87, 0.07, 0.05],
  [0.99, 0.1, 0.055],
];
const NEAR: readonly Peak[] = [
  [0.03, 0.225, 0.08],
  [0.155, 0.155, 0.06],
  [0.265, 0.09, 0.05],
  [0.74, 0.1, 0.055],
  [0.87, 0.15, 0.06],
  [0.99, 0.205, 0.07],
];

export function scenery(w: number, h: number): string {
  const sun = sunAt(w, h);
  const defs =
    `<defs>` +
    `<radialGradient id="jadeSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.sun}" stop-opacity="0.95"/><stop offset="0.3" stop-color="${C.sun}" stop-opacity="0.5"/><stop offset="1" stop-color="${C.sun}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="jadeVeil" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.mist}" stop-opacity="0.95"/><stop offset="0.6" stop-color="${C.mist}" stop-opacity="0.55"/><stop offset="1" stop-color="${C.mist}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="jadeGround" gradientUnits="userSpaceOnUse" x1="0" y1="${n(h * 0.74)}" x2="0" y2="${n(h)}"><stop offset="0" stop-color="${C.mist}" stop-opacity="0"/><stop offset="0.19" stop-color="${C.mist}"/><stop offset="0.32" stop-color="${C.ground}"/><stop offset="0.66" stop-color="${C.groundMid}"/><stop offset="1" stop-color="${C.groundDeep}"/></linearGradient>` +
    `<linearGradient id="jadeWater" gradientUnits="userSpaceOnUse" x1="0" y1="${n(h * 0.74)}" x2="0" y2="${n(h)}"><stop offset="0" stop-color="${C.mist}"/><stop offset="0.25" stop-color="${C.water}"/><stop offset="1" stop-color="${C.waterDeep}"/></linearGradient>` +
    `<linearGradient id="jadeRoof" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.roofLight}"/><stop offset="0.45" stop-color="${C.roof}"/><stop offset="1" stop-color="${C.roofDeep}"/></linearGradient>` +
    `<linearGradient id="jadeWall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.wall}"/><stop offset="1" stop-color="${C.wallShade}"/></linearGradient>` +
    `</defs>`;

  /* The pale sun, a blush at its heart, in a wide soft light. */
  const sky =
    `<circle cx="${n(sun.x)}" cy="${n(sun.y)}" r="${n(sun.r * 5)}" fill="url(#jadeSun)" opacity="0.8"/>` +
    `<circle cx="${n(sun.x)}" cy="${n(sun.y)}" r="${n(sun.r)}" fill="${C.sunBlush}" opacity="0.38"/>` +
    `<ellipse cx="${n(w * 0.12)}" cy="${n(h * 0.2)}" rx="${n(w * 0.3)}" ry="${n(h * 0.007)}" fill="${C.mist}" opacity="0.5"/>` +
    `<ellipse cx="${n(w * 0.4)}" cy="${n(h * 0.225)}" rx="${n(w * 0.22)}" ry="${n(h * 0.005)}" fill="${C.mist}" opacity="0.4"/>`;

  /* Three ranges, far to near, with mist lying between them. */
  const far = range("jadeFar", w, h, FAR, 0.645, C.peakFar, C.peakMid, C.peakMid);
  const mid = range("jadeMid", w, h, MID, 0.71, C.peakMid, C.peakNear, C.peakNear);
  const near = range("jadeNear", w, h, NEAR, 0.785, C.peakNear, C.peakDeep, C.peakDeep) + strokes(w, h, NEAR.filter((p) => p[1] > 0.1), 0.785);
  const mist1 = veil(w, 0.628, h, 0.014, 0.7, 0.1);
  const mist2 = veil(w, 0.7, h, 0.016, 0.75, 0.55);
  const mist3 = veil(w, 0.765, h, 0.014, 0.8, 0.3);

  /* The valley floor and the river winding down it. */
  const ground = `<rect x="0" y="${n(h * 0.74)}" width="${n(w)}" height="${n(h * 0.26)}" fill="url(#jadeGround)"/>`;
  const water = river(w, h);

  /* Trees behind the mosque, the mosque, and trees before it. */
  const { u, px, by } = layout(w, h);
  const behind =
    tree(px + 15 * u, by - 3 * u, 13 * u, 1, true) +
    tree(px - 30 * u, by - 1 * u, 12 * u, 2, true) +
    tree(px + 22 * u, by - 2 * u, 15 * u, 3) +
    tree(px - 7 * u, by - 4 * u, 10 * u, 4, true);
  const before = tree(px - 31 * u, by + 3.5 * u, 10 * u, 5) + tree(px + 11 * u, by + 4.5 * u, 8 * u, 6) + tree(px - 3 * u, by + 5 * u, 6.5 * u, 7);

  /* A little far bank on the left with a few trees, and reeds along the near water. */
  const left = tree(w * 0.2, h * 0.79, h * 0.028, 8, true) + tree(w * 0.27, h * 0.787, h * 0.022, 9, true) + tree(w * 0.12, h * 0.8, h * 0.032, 10);
  let reeds = "";
  for (let i = 0; i < 9; i++) {
    const x = w * (0.52 + i * 0.022);
    const y = h * (0.86 + (i % 3) * 0.006);
    reeds += `<path d="M${n(x)} ${n(y)}Q${n(x + 2)} ${n(y - h * 0.015)} ${n(x + 5 + (i % 2) * 3)} ${n(y - h * 0.026)}" fill="none" stroke="${C.bambooDeep}" stroke-width="${n(Math.max(0.8, w * 0.0025))}" stroke-linecap="round" opacity="0.45"/>`;
  }

  /* Bamboo at the left edge of the near bank. */
  const bt = h * 0.26;
  const grove = bamboo(w * 0.03, h * 1.0, bt, 0.05, 0, false) + bamboo(w * 0.085, h * 1.01, bt * 0.9, 0.1, 1, true) + bamboo(w * -0.01, h * 1.02, bt * 1.05, 0.02, 2, true);

  /* The near bank in front, darker, a soft lip along its edge. */
  const bankFront = `<path d="M0 ${n(h * 0.9)}Q${n(w * 0.12)} ${n(h * 0.885)} ${n(w * 0.22)} ${n(h * 0.91)}Q${n(w * 0.3)} ${n(h * 0.93)} ${n(w * 0.27)} ${n(h)}L0 ${n(h)}Z" fill="${C.groundDeep}" opacity="0.8"/>`;
  const bankRight = `<path d="M${n(w)} ${n(h * 0.88)}Q${n(w * 0.8)} ${n(h * 0.875)} ${n(w * 0.68)} ${n(h * 0.92)}Q${n(w * 0.62)} ${n(h * 0.95)} ${n(w * 0.66)} ${n(h)}L${n(w)} ${n(h)}Z" fill="${C.groundDeep}" opacity="0.7"/>`;

  return defs + sky + far + mist1 + mid + mist2 + near + mist3 + ground + knolls(w, h) + water + left + behind + mosque(w, h) + before + reeds + bankRight + bankFront + grove + branch(w, h);
}

/* ---------- Moving layers ---------- */

/*
  The mist that slides between the ranges, drawn 1.5 screens wide so it can
  move sideways without showing an end: lay it from -0.25w. `which` picks one
  of two bands, so they can move at their own pace.
*/
export function mist(w: number, h: number, which: 0 | 1): string {
  const W = w * 1.5;
  const defs = `<defs><radialGradient id="jadeDrift${which}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.mist}" stop-opacity="0.92"/><stop offset="0.55" stop-color="${C.mist}" stop-opacity="0.5"/><stop offset="1" stop-color="${C.mist}" stop-opacity="0"/></radialGradient></defs>`;
  const rows = which === 0 ? [0.655, 0.6] : [0.72, 0.68];
  let out = "";
  rows.forEach((y, r) => {
    for (let i = 0; i < 5; i++) {
      const cx = W * ((i + 0.5 + r * 0.45 + which * 0.2) / 5);
      const rx = w * (0.2 + ((i * 3 + r + which) % 4) * 0.04);
      const ry = h * (r === 0 ? 0.016 : 0.01) * (1 + ((i + which) % 3) * 0.2);
      out += `<ellipse cx="${n(cx)}" cy="${n(h * (y + ((i * 7 + which) % 3) * 0.004))}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#jadeDrift${which})" opacity="${r === 0 ? 0.85 : 0.6}"/>`;
    }
  });
  return defs + out;
}

/* The sun breaking through: a wide warm light and soft rays falling toward the peaks. */
export function sunburst(w: number, h: number): string {
  const sun = sunAt(w, h);
  const defs =
    `<defs><radialGradient id="jadeBurst" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.glow}" stop-opacity="1"/><stop offset="0.12" stop-color="${C.glow}" stop-opacity="0.75"/><stop offset="0.45" stop-color="${C.glow}" stop-opacity="0.22"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="jadeRay" gradientUnits="userSpaceOnUse" x1="${n(sun.x)}" y1="${n(sun.y)}" x2="${n(sun.x + w * 0.3)}" y2="${n(h * 0.7)}"><stop offset="0" stop-color="${C.ray}" stop-opacity="0.7"/><stop offset="1" stop-color="${C.ray}" stop-opacity="0"/></linearGradient></defs>`;
  let rays = "";
  const reach = h * 0.62;
  [-0.55, -0.25, 0.05, 0.35, 0.62, 0.9, 1.15].forEach((a, i) => {
    const ang = Math.PI / 2 - 0.5 + a * 0.55;
    const spread = 0.035 + (i % 3) * 0.012;
    const x1 = sun.x + Math.cos(ang - spread) * reach;
    const y1 = sun.y + Math.sin(ang - spread) * reach;
    const x2 = sun.x + Math.cos(ang + spread) * reach;
    const y2 = sun.y + Math.sin(ang + spread) * reach;
    rays += `<path d="M${n(sun.x)} ${n(sun.y)}L${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}Z" fill="url(#jadeRay)" opacity="${0.5 + (i % 2) * 0.2}"/>`;
  });
  return (
    defs +
    rays +
    `<circle cx="${n(sun.x)}" cy="${n(sun.y)}" r="${n(Math.max(w, h) * 0.42)}" fill="url(#jadeBurst)"/>` +
    `<circle cx="${n(sun.x)}" cy="${n(sun.y)}" r="${n(sun.r * 0.95)}" fill="${C.sun}"/>` +
    `<circle cx="${n(sun.x)}" cy="${n(sun.y)}" r="${n(sun.r * 0.95)}" fill="${C.sunBlush}" opacity="0.3"/>`
  );
}

/* One plum petal for things that fall: round, a little longer than wide, pinched at its base. */
export function petalPath(size: number): string {
  const s = size;
  return `M${n(s * 0.5)} ${n(s * 0.95)}C${n(s * 0.1)} ${n(s * 0.75)} ${n(s * 0.02)} ${n(s * 0.2)} ${n(s * 0.5)} ${n(s * 0.06)}C${n(s * 0.98)} ${n(s * 0.2)} ${n(s * 0.9)} ${n(s * 0.75)} ${n(s * 0.5)} ${n(s * 0.95)}Z`;
}
