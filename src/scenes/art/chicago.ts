import { SCENE_ART } from "../../theme/tokens";

/*
  Chicago lakefront: the still scenery, as SVG markup for a w by h window.
  Pure: no React, no colors of its own (SCENE_ART.chicago in theme/tokens).

  Blue hour, just after sunset, seen from across the water. Back to front: a
  deep blue sky going violet, with a last thin band of rose and orange at
  the horizon; far buildings in haze; the skyline, with five towers of its
  own (a stepped bundle of dark tubes, a gilded 1920s tower, a slim white
  one with a slanted diamond roof, one with rippling balconies, and a tall
  black one that tapers up to a pair of white antennas); the lake with the
  long reflections of the lights; a pier with a great lit wheel; and in the
  near corner a stepped stone shore with prairie grasses.

  The scene draws it in parts, `back`, the wheel, the boat and `front`, so
  the wheel can turn and the boat can cross. `scenery` is all of it at rest.
*/
const C = SCENE_ART.chicago;

const n = (v: number) => String(Math.round(v * 10) / 10);
const n2 = (v: number) => String(Math.round(v * 100) / 100);

/* A fixed scatter in 0 to 1, the same on every run. */
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const box = (x: number, y: number, wd: number, ht: number) => `M${n(x)} ${n(y)}h${n(wd)}v${n(ht)}h${n(-wd)}z`;

/* Groups of windows that come on in turn, columns of light on the lake that shimmer in turn, and the bands of the celebration's wave. */
export const LIGHT_GROUPS = 6;
export const GLEAM_GROUPS = 3;
export const WAVE_BANDS = 6;

/*
  Where things stand: u is a hundredth of the tallest antenna's height, s a
  hundredth of the width (less on a short wide window), then the waterline,
  the top of the tab bar, the pier's deck, the wheel and the boat's lane.
*/
export function layout(w: number, h: number) {
  const horizon = h * 0.73;
  const top = h * 0.525;
  const u = (horizon - top) / 100;
  const s = Math.min(w / 100, (h * 0.46) / 100);
  const foot = h - 84;
  const span = foot - horizon;
  const deck = horizon + span * 0.1;
  const wheelR = 7.8 * s;
  return {
    u,
    s,
    horizon,
    top,
    foot,
    span,
    deck,
    lane: horizon + span * 0.47,
    wheel: { x: w * 0.85, y: deck - wheelR - 2.6 * s, r: wheelR },
    willis: w * 0.2,
    gilded: w * 0.318,
    diamond: w * 0.425,
    ripple: w * 0.555,
    taper: w * 0.678,
  };
}

/* The tips of the four antennas, where the red beacons sit: two on each of the dark towers. */
export function beacons(w: number, h: number): { x: number; y: number }[] {
  const { u, horizon, willis, taper } = layout(w, h);
  return [
    { x: willis - 2.4 * u, y: horizon - 97 * u },
    { x: willis + 2.4 * u, y: horizon - 100 * u },
    { x: taper - 2.3 * u, y: horizon - 91 * u },
    { x: taper + 2.3 * u, y: horizon - 88 * u },
  ];
}

/* ---------- The ordinary buildings ---------- */

type Block = { x: number; wd: number; ht: number; kind: "flat" | "step" | "slant" | "tank" | "crown" };

/* The nearer buildings between the great towers: center as a fraction of the width, width as a fraction, height in units. */
const MID: readonly [number, number, number, Block["kind"]][] = [
  [0.02, 0.06, 22, "flat"],
  [0.075, 0.04, 34, "step"],
  [0.12, 0.05, 25, "tank"],
  [0.262, 0.045, 38, "slant"],
  [0.285, 0.05, 21, "flat"],
  [0.365, 0.045, 30, "tank"],
  [0.488, 0.043, 58, "crown"],
  [0.515, 0.04, 27, "flat"],
  [0.615, 0.05, 33, "step"],
  [0.638, 0.04, 22, "tank"],
  [0.745, 0.045, 36, "slant"],
  [0.79, 0.05, 24, "flat"],
  [0.842, 0.042, 29, "step"],
  [0.895, 0.05, 19, "tank"],
  [0.945, 0.04, 25, "flat"],
  [0.985, 0.05, 16, "flat"],
];

function mids(w: number): Block[] {
  return MID.map(([x, wd, ht, kind]) => ({ x: x * w, wd: wd * w, ht, kind }));
}

function blockPath(b: Block, base: number, u: number): string {
  const l = b.x - b.wd / 2;
  const T = base - b.ht * u;
  switch (b.kind) {
    case "step":
      return box(l, T + 7 * u, b.wd, base - T - 7 * u) + box(l + b.wd * 0.16, T + 3 * u, b.wd * 0.68, 5 * u) + box(l + b.wd * 0.32, T, b.wd * 0.36, 4 * u);
    case "slant":
      return `M${n(l)} ${n(base)}V${n(T + 5 * u)}L${n(l + b.wd)} ${n(T)}V${n(base)}Z`;
    case "tank": {
      /* A rooftop water tank on its legs, the old roofs' own silhouette. */
      const tx = l + b.wd * 0.66;
      return (
        box(l, T, b.wd, base - T) +
        `M${n(tx - 1.6 * u)} ${n(T - 1.6 * u)}V${n(T - 4.4 * u)}L${n(tx)} ${n(T - 6 * u)}L${n(tx + 1.6 * u)} ${n(T - 4.4 * u)}V${n(T - 1.6 * u)}Z` +
        box(tx - 1.4 * u, T - 1.7 * u, 0.5 * u, 1.8 * u) +
        box(tx + 0.9 * u, T - 1.7 * u, 0.5 * u, 1.8 * u)
      );
    }
    default:
      return box(l, T, b.wd, base - T);
  }
}

/* ---------- Windows ---------- */

type Pane = { x: number; y: number; r: number; cool: boolean };

/* Panes in rows and columns over a face, a share `keep` of them lit. */
function face(out: Pane[], seed: number, x0: number, x1: number, y0: number, y1: number, dx: number, dy: number, keep: number): void {
  const cols = Math.max(1, Math.floor((x1 - x0) / dx));
  const rows = Math.max(0, Math.floor((y1 - y0) / dy));
  const gap = (x1 - x0) / cols;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const k = seed * 1009 + r * 37 + c * 7;
      if (rnd(k) > keep) continue;
      out.push({ x: x0 + (c + 0.5) * gap, y: y0 + r * dy, r: rnd(k + 0.5), cool: rnd(k + 0.25) > 0.78 });
    }
}

/* Every lit window of the skyline: a scatter of them on an ordinary evening, or, `full`, most of them. */
export function windows(w: number, h: number, full = false): Pane[] {
  const more = full ? 2.5 : 1;
  const L = layout(w, h);
  const { u, horizon: b } = L;
  const out: Pane[] = [];
  const dx = Math.max(2.6, 1.7 * u);
  const dy = Math.max(3, 2 * u);
  mids(w).forEach((m, i) => {
    /* The tall pale slab is all fine lines, so it keeps fewer. */
    face(out, i + 1, m.x - m.wd / 2 + u, m.x + m.wd / 2 - u, b - m.ht * u + (m.kind === "flat" || m.kind === "crown" ? 2.5 : 8.5) * u, b - 5 * u, dx, dy, (m.kind === "crown" ? 0.14 : 0.27) * more);
  });
  /* The bundled tubes, column by column. */
  face(out, 31, L.willis - 8 * u, L.willis - 2.9 * u, b - 58 * u, b - 5 * u, dx, dy, 0.24 * more);
  face(out, 32, L.willis - 2.6 * u, L.willis + 2.6 * u, b - 80 * u, b - 5 * u, dx, dy, 0.24 * more);
  face(out, 33, L.willis + 2.9 * u, L.willis + 8 * u, b - 69 * u, b - 5 * u, dx, dy, 0.24 * more);
  face(out, 34, L.gilded - 4 * u, L.gilded + 4 * u, b - 31 * u, b - 5 * u, dx, dy, 0.32 * more);
  face(out, 35, L.ripple - 4.6 * u, L.ripple + 4.6 * u, b - 47 * u, b - 5 * u, dx, dy, 0.24 * more);
  /* The tapering tower: its rows narrow as they climb. */
  for (let k = 0; k < 6; k++) {
    const lo = 5 + k * 9.4;
    const half = taperHalf(lo + 9.4) - 1;
    face(out, 40 + k, L.taper - half * u, L.taper + half * u, b - (lo + 9.4) * u, b - lo * u, dx, dy, 0.25 * more);
  }
  return out;
}

/* Which group a window lights with; the rest (none) stay lit. */
const groupOf = (p: Pane) => (p.r < 0.4 ? -1 : Math.min(LIGHT_GROUPS - 1, Math.floor(((p.r - 0.4) / 0.6) * LIGHT_GROUPS)));

function panes(ps: Pane[], u: number, grow = 1): string {
  const a = Math.max(1, 0.72 * u) * grow;
  const b = Math.max(1.2, 0.92 * u) * grow;
  const d = (cool: boolean) =>
    ps
      .filter((p) => p.cool === cool)
      .map((p) => box(p.x - a / 2, p.y - (b * (grow - 1)) / 2, a, b))
      .join("");
  return `<path d="${d(false)}" fill="${C.window}"/><path d="${d(true)}" fill="${C.windowCool}"/>`;
}

/* The windows of group g, lit. The scene lays this over the drawing and fades it in and out. */
export function lights(w: number, h: number, g: number): string {
  const { u } = layout(w, h);
  return panes(
    windows(w, h).filter((p) => groupOf(p) === g),
    u,
  );
}

/* ---------- The great towers ---------- */

/* Half the tapering tower's width at a height, in units. */
function taperHalf(ht: number): number {
  return 8.6 - (Math.min(ht, 68) / 68) * 3.7;
}

/* A white antenna in narrowing stages, from y0 up to y1. */
function antenna(x: number, y0: number, y1: number, u: number): string {
  const H = y0 - y1;
  return box(x - 0.6 * u, y0 - H * 0.36, 1.2 * u, H * 0.36) + box(x - 0.38 * u, y0 - H * 0.7, 0.76 * u, H * 0.36) + box(x - 0.2 * u, y1, 0.4 * u, H * 0.32);
}

function willis(w: number, h: number): string {
  const { u, horizon: b, willis: x } = layout(w, h);
  const X = (v: number) => x + v * u;
  const Y = (v: number) => b - v * u;
  /* Nine tubes seen from the front: three columns ending at different heights, with the lower ones behind showing past them. */
  let lines = "";
  for (let k = 0; k <= 9; k++) {
    const v = -8.4 + (k * 16.8) / 9;
    const t = v < -2.9 ? 60 : v < 2.9 ? 83 : 71;
    lines += `M${n(X(v))} ${n(Y(3))}V${n(Y(t))}`;
  }
  const bands = [
    [-8.4, 5.6, 26],
    [-8.4, 5.6, 57.4],
    [-2.8, 5.6, 26],
    [-2.8, 5.6, 57.4],
    [-2.8, 5.6, 80],
    [2.8, 5.6, 26],
    [2.8, 5.6, 57.4],
    [2.8, 5.6, 68.4],
  ]
    .map(([l, wd, at]) => box(X(l), Y(at + 2), wd * u, 1.7 * u))
    .join("");
  return (
    `<path d="${antenna(X(-2.4), Y(84), Y(97), u)}${antenna(X(2.4), Y(84), Y(100), u)}" fill="${C.antenna}"/>` +
    `<path d="${box(X(-8.4), Y(61), 5.6 * u, 61 * u)}" fill="url(#chicagoTubeA)"/>` +
    `<path d="${box(X(2.8), Y(72), 5.6 * u, 72 * u)}" fill="url(#chicagoTubeC)"/>` +
    `<path d="${box(X(-2.8), Y(84), 5.6 * u, 84 * u)}" fill="url(#chicagoTubeB)"/>` +
    `<path d="${lines}" stroke="${C.steel}" stroke-width="${n2(0.22 * u)}" opacity="0.45"/>` +
    `<path d="${bands}" fill="${C.black}" opacity="0.9"/>` +
    /* The last of the sky along each roof and down the sunset side. */
    `<path d="${box(X(-8.4), Y(61), 5.6 * u, 0.5 * u)}${box(X(2.8), Y(72), 5.6 * u, 0.5 * u)}${box(X(-2.8), Y(84), 5.6 * u, 0.6 * u)}" fill="${C.rim}" opacity="0.85"/>` +
    `<path d="${box(X(8), Y(72), 0.4 * u, 69 * u)}" fill="${C.rim}" opacity="0.5"/>`
  );
}

function taper(w: number, h: number): string {
  const { u, horizon: b, taper: x } = layout(w, h);
  const X = (v: number) => x + v * u;
  const Y = (v: number) => b - v * u;
  const at = (ht: number, side: number) => `${n(X(side * taperHalf(ht)))} ${n(Y(ht))}`;
  /* The great crossed braces up its face, each stage a little shorter than the one under it. */
  const stages = [2, 17, 31, 43.5, 54, 63];
  let brace = "";
  for (let k = 0; k < stages.length - 1; k++) {
    const lo = stages[k];
    const hi = stages[k + 1];
    brace += `M${at(lo, -1)}L${at(hi, 1)}M${at(lo, 1)}L${at(hi, -1)}M${at(hi, -1)}L${at(hi, 1)}`;
  }
  return (
    `<path d="${antenna(X(-2.3), Y(69.5), Y(91), u)}${antenna(X(2.3), Y(69.5), Y(88), u)}" fill="${C.antenna}"/>` +
    box2(X(-3.6), Y(70), 7.2 * u, 2.4 * u, C.black) +
    `<path d="M${at(0, -1)}L${at(68, -1)}L${at(68, 1)}L${at(0, 1)}Z" fill="url(#chicagoTaper)"/>` +
    `<path d="${brace}" stroke="${C.steel}" stroke-width="${n2(0.42 * u)}" opacity="0.8" fill="none"/>` +
    /* The white band of light around its crown. */
    `<ellipse cx="${n(x)}" cy="${n(Y(66))}" rx="${n(11 * u)}" ry="${n(5 * u)}" fill="url(#chicagoCrown)"/>` +
    `<path d="M${at(67, -1)}L${at(67, 1)}L${at(65.4, 1)}L${at(65.4, -1)}Z" fill="${C.white}"/>` +
    `<path d="M${at(1, 1)}L${at(65, 1)}" stroke="${C.rim}" stroke-width="${n2(0.45 * u)}" opacity="0.65"/>`
  );
}

const box2 = (x: number, y: number, wd: number, ht: number, fill: string) => `<path d="${box(x, y, wd, ht)}" fill="${fill}"/>`;

/* The slim white tower: two faces meeting on a sharp front edge, under a slanted diamond of a roof. */
function diamond(w: number, h: number): string {
  const { u, horizon: b, diamond: x } = layout(w, h);
  const P = (v: number, ht: number) => `${n(x + v * u)} ${n(b - ht * u)}`;
  const F = -0.8;
  /* The roof's four corners: the low front point, the two shoulders and the high back point. */
  const roofD = `M${P(F, 30)}L${P(-6, 39)}L${P(1.4, 52)}L${P(6, 41)}Z`;
  let stripes = "";
  for (let k = 0; k < 13; k++) {
    const y = 4 + k * 2.6;
    if (y < 29) stripes += `M${P(-6, y)}L${P(F, y)}L${P(6, y)}`;
    else stripes += `M${P(-6, y)}L${P(-6 + ((39 - y) / 9) * 5.2, y)}M${P(6, y)}L${P(6 - ((41 - y) / 11) * 6.8, y)}`;
  }
  let ribs = "";
  for (let k = 1; k < 6; k++) {
    const t = k / 6;
    ribs += `M${P(F + (-6 - F) * t, 30 + 9 * t)}L${P(6 + (1.4 - 6) * t, 41 + 11 * t)}`;
  }
  return (
    `<path d="M${P(-6, 0)}L${P(-6, 39)}L${P(F, 30)}L${P(F, 0)}Z" fill="url(#chicagoPaleB)"/>` +
    `<path d="M${P(F, 0)}L${P(F, 30)}L${P(6, 41)}L${P(6, 0)}Z" fill="url(#chicagoPaleA)"/>` +
    `<path d="${stripes}" stroke="${C.glass}" stroke-width="${n2(0.95 * u)}" fill="none" opacity="0.72"/>` +
    `<path d="${roofD}" fill="url(#chicagoRoof)"/>` +
    `<path d="${ribs}" stroke="${C.glass}" stroke-width="${n2(0.4 * u)}" opacity="0.6"/>` +
    `<path d="${roofD}" fill="none" stroke="${C.white}" stroke-width="${n2(0.45 * u)}" stroke-linejoin="round" opacity="0.8"/>`
  );
}

/* The tower of rippling balconies: every floor a pale slab that swells and draws back, no two alike. */
function ripple(w: number, h: number): string {
  const { u, horizon: b, ripple: x } = layout(w, h);
  const top = 50;
  const edge = (y: number, side: number) => side * (5.5 + 0.75 * Math.sin(y * 0.29 + (side > 0 ? 0.4 : 2.6)) + 0.35 * Math.sin(y * 0.63 + side));
  let slabs = "";
  let sheen = "";
  for (let y = 4; y < top; y += 1.75) {
    const l = edge(y, -1);
    const r = edge(y, 1);
    const c1 = 0.9 * Math.sin(y * 0.31);
    const c2 = 0.9 * Math.sin(y * 0.31 + 2.4);
    slabs += `M${n(x + l * u)} ${n(b - y * u)}C${n(x - 2 * u)} ${n(b - (y + c1) * u)} ${n(x + 2 * u)} ${n(b - (y + c2) * u)} ${n(x + r * u)} ${n(b - y * u)}`;
    /* Where a floor swells out it catches the light. */
    const m = 2.6 * Math.sin(y * 0.21 + 0.8);
    sheen += `M${n(x + (m - 1.5) * u)} ${n(b - (y + (c1 + c2) * 0.36) * u)}h${n(3 * u)}`;
  }
  return (
    box2(x - 5.1 * u, b - top * u, 10.2 * u, top * u, "url(#chicagoGlass)") +
    `<path d="${slabs}" stroke="${C.balcony}" stroke-width="${n2(0.62 * u)}" fill="none" opacity="0.72"/>` +
    `<path d="${sheen}" stroke="${C.white}" stroke-width="${n2(0.5 * u)}" opacity="0.5"/>` +
    box2(x - 3.4 * u, b - (top + 2) * u, 6.8 * u, 2.2 * u, C.near)
  );
}

/* The 1920s office tower: setbacks with small finials, long piers, and a gilded crown stepping in to a short mast. */
function gilded(w: number, h: number): string {
  const { u, horizon: b, gilded: x } = layout(w, h);
  const T = (half: number, lo: number, hi: number) => box(x - half * u, b - hi * u, half * 2 * u, (hi - lo) * u);
  let piers = "";
  for (let k = 0; k < 6; k++) piers += `M${n(x + (-4.2 + k * 1.68) * u)} ${n(b - 3 * u)}V${n(b - (k === 0 || k === 5 ? 33 : 39) * u)}`;
  const fin = (v: number, lo: number, hi: number) => `M${n(x + (v - 0.45) * u)} ${n(b - lo * u)}L${n(x + v * u)} ${n(b - hi * u)}L${n(x + (v + 0.45) * u)} ${n(b - lo * u)}Z`;
  const fins = [-4.9, -3.5, 3.5, 4.9].map((v) => fin(v, Math.abs(v) > 4 ? 33 : 40, Math.abs(v) > 4 ? 36 : 43.5)).join("") + [-2.2, 2.2].map((v) => fin(v, 45, 48)).join("");
  let arches = "";
  for (const v of [-1.35, 0, 1.35]) arches += `M${n(x + (v - 0.4) * u)} ${n(b - 41 * u)}v${n(-2.2 * u)}a${n2(0.4 * u)} ${n2(0.4 * u)} 0 0 1 ${n(0.8 * u)} 0v${n(2.2 * u)}z`;
  return (
    `<ellipse cx="${n(x)}" cy="${n(b - 46 * u)}" rx="${n(10 * u)}" ry="${n(11 * u)}" fill="url(#chicagoGold)"/>` +
    `<path d="${T(5.4, 0, 33)}${T(4, 33, 40)}" fill="url(#chicagoStone)"/>` +
    `<path d="${piers}" stroke="${C.stoneLit}" stroke-width="${n2(0.34 * u)}" opacity="0.55"/>` +
    `<path d="${T(2.7, 40, 45)}${T(1.8, 45, 48.5)}${T(1.1, 48.5, 51.5)}${T(0.55, 51.5, 54)}M${n(x - 0.3 * u)} ${n(b - 54 * u)}L${n(x)} ${n(b - 60 * u)}L${n(x + 0.3 * u)} ${n(b - 54 * u)}Z" fill="url(#chicagoGilt)"/>` +
    `<path d="${arches}" fill="${C.stone}" opacity="0.85"/>` +
    `<path d="${fins}${T(5.6, 32.4, 33.2)}${T(4.2, 39.4, 40.2)}${T(2.9, 44.5, 45.1)}" fill="${C.gold}"/>`
  );
}

/* ---------- Sky ---------- */

function defs(w: number, h: number): string {
  const { horizon: b, foot, u } = layout(w, h);
  const lin = (id: string, stops: [number, string, number?][], dir = `x1="0" y1="0" x2="0" y2="1"`) =>
    `<linearGradient id="chicago${id}" ${dir}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? "" : ` stop-opacity="${a}"`}/>`).join("")}</linearGradient>`;
  const rad = (id: string, stops: [number, string, number][]) =>
    `<radialGradient id="chicago${id}" cx="0.5" cy="0.5" r="0.5">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</radialGradient>`;
  const across = `x1="0" y1="0" x2="1" y2="0"`;
  /* The dark towers stand clear above and sink into the dusk's haze at the foot. */
  const tall = `gradientUnits="userSpaceOnUse" x1="0" y1="${n(b - 84 * u)}" x2="0" y2="${n(b)}"`;
  return (
    `<defs>` +
    lin("Dusk", [
      [0, C.skyBlue, 0],
      [0.4, C.skyViolet, 0.6],
      [0.74, C.skyMauve, 0.95],
      [0.89, C.skyRose, 1],
      [0.96, C.skyCoral, 1],
      [1, C.skyAmber, 1],
    ]) +
    rad("Glow", [
      [0, C.skyAmber, 0.6],
      [0.45, C.skyCoral, 0.22],
      [1, C.skyCoral, 0],
    ]) +
    lin("Lake", [
      [0, C.lakeRose],
      [0.1, C.lakeMauve],
      [0.34, C.lakeBlue],
      [0.75, C.lake],
      [1, C.lakeDeep],
    ], `gradientUnits="userSpaceOnUse" x1="0" y1="${n(b)}" x2="0" y2="${n(foot)}"`) +
    lin("Far", [
      [0, C.farTop],
      [1, C.farFoot],
    ]) +
    lin("Mid", [
      [0, C.midTop],
      [1, C.midFoot],
    ], `gradientUnits="userSpaceOnUse" x1="0" y1="${n(b - 40 * u)}" x2="0" y2="${n(b)}"`) +
    lin("TubeA", [
      [0, C.tubeDim],
      [1, C.near],
    ], tall) +
    lin("TubeB", [
      [0, C.tube],
      [1, C.near],
    ], tall) +
    lin("TubeC", [
      [0, C.tubeLit],
      [1, C.nearLit],
    ], tall) +
    lin("Taper", [
      [0, C.black],
      [0.7, C.tube],
      [1, C.tubeLit],
    ], across) +
    lin("PaleA", [
      [0, C.pale],
      [1, C.paleFoot],
    ]) +
    lin("PaleB", [
      [0, C.paleShade],
      [1, C.paleFoot],
    ]) +
    lin("Roof", [
      [0, C.balcony],
      [1, C.paleShade],
    ], `x1="0" y1="0" x2="0.4" y2="1"`) +
    lin("Glass", [
      [0, C.glassTop],
      [1, C.glass],
    ]) +
    lin("Stone", [
      [0, C.stoneLit],
      [0.5, C.stone],
      [1, C.near],
    ]) +
    lin("Gilt", [
      [0, C.gold],
      [1, C.giltDeep],
    ]) +
    lin("Haze", [
      [0, C.haze, 0],
      [1, C.haze, 0.5],
    ]) +
    rad("Crown", [
      [0, C.windowCool, 0.5],
      [1, C.windowCool, 0],
    ]) +
    rad("Gold", [
      [0, C.gold, 0.42],
      [1, C.gold, 0],
    ]) +
    rad("Column", [
      [0, C.window, 0.5],
      [0.5, C.gold, 0.2],
      [1, C.gold, 0],
    ]) +
    rad("Lamp", [
      [0, C.window, 0.55],
      [0.4, C.gold, 0.18],
      [1, C.gold, 0],
    ]) +
    `</defs>`
  );
}

/* A long wisp of cloud, tapering at both ends, its underside touched by the last light. */
function wisp(x: number, y: number, len: number, t: number, lit: string, o: number): string {
  const l = x - len / 2;
  const r = x + len / 2;
  const d = (dy: number, k: number) =>
    `M${n(l)} ${n(y + dy)}C${n(l + len * 0.25)} ${n(y - t * k + dy)} ${n(l + len * 0.6)} ${n(y - t * 1.3 * k + dy)} ${n(r)} ${n(y - t * 0.6 + dy)}C${n(l + len * 0.7)} ${n(y + t * 0.5 * k + dy)} ${n(l + len * 0.3)} ${n(y + t * 0.7 * k + dy)} ${n(l)} ${n(y + dy)}Z`;
  return `<path d="${d(0, 1)}" fill="${C.cloud}" opacity="${o}"/><path d="${d(t * 0.3, 0.45)}" fill="${lit}" opacity="${n2(o * 0.8)}"/>`;
}

function sky(w: number, h: number): string {
  const { horizon: b } = layout(w, h);
  const y0 = h * 0.36;
  let stars = "";
  for (let k = 0; k < 24; k++) {
    const y = h * (0.015 + rnd(k + 20) * 0.27);
    stars += `<circle cx="${n(rnd(k + 5) * w)}" cy="${n(y)}" r="${n2(0.45 + rnd(k + 60) * 0.6)}" fill="${C.white}" opacity="${n2((0.25 + rnd(k + 90) * 0.5) * (1 - y / (h * 0.36)))}"/>`;
  }
  return (
    stars +
    `<rect x="0" y="${n(y0)}" width="${n(w)}" height="${n(b - y0 + 1)}" fill="url(#chicagoDusk)"/>` +
    `<ellipse cx="${n(w * 0.52)}" cy="${n(b)}" rx="${n(w * 0.62)}" ry="${n(h * 0.075)}" fill="url(#chicagoGlow)"/>` +
    /* Wisps high in the corners, and low ones over the horizon that still hold the sunset. */
    wisp(w * 0.9, h * 0.075, w * 0.62, h * 0.008, C.cloudLit, 0.3) +
    wisp(w * 0.98, h * 0.098, w * 0.4, h * 0.005, C.cloudLit, 0.26) +
    wisp(w * 0.04, h * 0.142, w * 0.42, h * 0.006, C.cloudLit, 0.24) +
    wisp(w * 0.93, h * 0.578, w * 0.38, h * 0.006, C.skyRose, 0.5) +
    wisp(w * 0.02, h * 0.602, w * 0.34, h * 0.005, C.skyRose, 0.55) +
    wisp(w * 0.86, h * 0.622, w * 0.3, h * 0.004, C.skyCoral, 0.55)
  );
}

function skyline(w: number, h: number): string {
  const { u, horizon: b } = layout(w, h);
  let far = "";
  for (let i = 0; i < 30; i++) {
    const x = ((i + 0.5) / 30 + (rnd(i + 200) - 0.5) * 0.02) * w;
    const kinds: Block["kind"][] = ["flat", "step", "flat", "slant", "tank"];
    far += blockPath({ x, wd: w * (0.026 + rnd(i + 240) * 0.026), ht: 16 + rnd(i + 280) * 26 * (0.5 + 0.5 * Math.sin((i / 30) * 3.1416)), kind: kinds[i % 5] }, b, u);
  }
  const ms = mids(w);
  const slab = ms.filter((m) => m.kind === "crown");
  const rest = ms.filter((m) => m.kind !== "crown");
  /* A thread of sunset down the side of each building that faces it. */
  const rims = rest
    .map((m) => {
      const right = m.x < w * 0.5;
      const T = b - (m.ht - (m.kind === "step" ? 7 : m.kind === "slant" ? 5 : 0)) * u;
      return box(right ? m.x + m.wd / 2 - 0.4 * u : m.x - m.wd / 2, T, 0.4 * u, b - T);
    })
    .join("");
  const pale = slab
    .map((m) => {
      let fl = "";
      for (let k = 1; k < 8; k++) fl += `M${n(m.x - m.wd / 2 + (k * m.wd) / 8)} ${n(b - 2 * u)}V${n(b - (m.ht - 2.4) * u)}`;
      return box2(m.x - m.wd / 2, b - m.ht * u, m.wd, m.ht * u, "url(#chicagoPaleB)") + `<path d="${fl}" stroke="${C.glass}" stroke-width="${n2(0.42 * u)}" opacity="0.6"/>`;
    })
    .join("");
  /* The park along the shore: a low line of trees, and the string of lamps on the drive. */
  let trees = `M0 ${n(b + 0.6)}`;
  const m = 46;
  for (let i = 0; i < m; i++) {
    const x0 = (i / m) * w;
    const x1 = ((i + 1) / m) * w;
    const lean = (rnd(i + 430) - 0.5) * 0.7 * (x1 - x0);
    const up = (0.8 + rnd(i + 400) * 5) * u;
    trees += `L${n(x0)} ${n(b - 1.4 * u)}Q${n((x0 + x1) / 2 + lean)} ${n(b - 1.4 * u - up)} ${n(x1)} ${n(b - 1.4 * u)}`;
  }
  trees += `L${n(w)} ${n(b + 0.6)}Z`;
  let lamps = "";
  for (let i = 0; i < 34; i++) lamps += `<circle cx="${n(((i + 0.5) / 34) * w)}" cy="${n(b - 1.3 * u)}" r="${n2(Math.max(0.55, 0.36 * u))}"/>`;
  return (
    `<path d="${far}" fill="url(#chicagoFar)" opacity="0.9"/>` +
    pale +
    `<path d="${rest.map((r) => blockPath(r, b, u)).join("")}" fill="url(#chicagoMid)"/>` +
    `<path d="${rims}" fill="${C.rim}" opacity="0.45"/>` +
    willis(w, h) +
    gilded(w, h) +
    diamond(w, h) +
    ripple(w, h) +
    taper(w, h) +
    `<rect x="0" y="${n(b - 17 * u)}" width="${n(w)}" height="${n(17 * u)}" fill="url(#chicagoHaze)"/>` +
    `<path d="${trees}" fill="${C.trees}"/>` +
    `<g fill="${C.gold}" opacity="0.9">${lamps}</g>` +
    panes(
      windows(w, h).filter((p) => groupOf(p) < 0),
      u,
    ) +
    beacons(w, h)
      .map((q) => `<circle cx="${n(q.x)}" cy="${n(q.y)}" r="${n2(0.7 * u)}" fill="${C.beacon}" opacity="0.75"/>`)
      .join("")
  );
}

/* ---------- Lake ---------- */

/* The lights that lie long on the water: where, how wide, how far down the lake they reach, and their color. */
function sources(w: number, h: number): { x: number; half: number; reach: number; color: string }[] {
  const L = layout(w, h);
  const { s } = L;
  return [
    { x: w * 0.05, half: 1.5, reach: 0.42, color: C.window },
    { x: L.willis - 0.9 * s, half: 2, reach: 0.72, color: C.window },
    { x: L.gilded, half: 2, reach: 0.66, color: C.gold },
    { x: L.diamond, half: 2.2, reach: 0.6, color: C.white },
    { x: w * 0.488, half: 1.4, reach: 0.5, color: C.window },
    { x: L.ripple, half: 1.9, reach: 0.62, color: C.windowCool },
    { x: L.taper, half: 2.3, reach: 0.85, color: C.window },
    { x: w * 0.755, half: 1.5, reach: 0.62, color: C.gold },
    { x: L.wheel.x - 3.8 * s, half: 2.3, reach: 0.9, color: C.gold },
    { x: L.wheel.x + 0.4 * s, half: 2.8, reach: 1, color: C.wheelRose },
    { x: L.wheel.x + 4.6 * s, half: 2.2, reach: 0.84, color: C.wheelTeal },
    { x: w * 0.965, half: 1.5, reach: 0.6, color: C.window },
  ];
}

/* The lights' reflections as short level strokes, finer far off and broader near; group g of them, or all. A band of x from x0 to x1 can be asked for alone. */
export function gleams(w: number, h: number, g: number | null, x0 = -1, x1 = Infinity): string {
  const { s, horizon: b, span, deck } = layout(w, h);
  return sources(w, h)
    .map((q, i) => {
      if (q.x < x0 || q.x >= x1) return "";
      let near = "";
      let far = "";
      const rows = Math.round(24 * q.reach);
      for (let k = 0; k < rows; k++) {
        if (g !== null && (k + i) % GLEAM_GROUPS !== g) continue;
        const f = Math.pow((k + 0.6) / 24, 1.25);
        const t = k / rows;
        const half = q.half * s * (0.55 + 0.75 * f) * (0.35 + 0.75 * rnd(i * 50 + k)) * (1 - 0.45 * t);
        const x = q.x + (rnd(i * 50 + k + 900) - 0.5) * s * (0.6 + 3.2 * f);
        const y = b + (0.6 + (rnd(i * 50 + k + 400) - 0.5) * 1.1 * (0.4 + f)) * s + f * span;
        /* On the pier's side the open water begins below the pier. */
        if (q.x > w * 0.63 && y < deck + 2.7 * s) continue;
        const d = `M${n(x - half)} ${n(y)}h${n(half * 2)}`;
        if (t < 0.55) near += d;
        else far += d;
      }
      const sw = Math.max(0.8, 0.34 * s);
      return (
        (near ? `<path d="${near}" stroke="${q.color}" stroke-width="${n2(sw)}" stroke-linecap="round" opacity="0.85"/>` : "") +
        (far ? `<path d="${far}" stroke="${q.color}" stroke-width="${n2(sw * 1.15)}" stroke-linecap="round" opacity="0.45"/>` : "")
      );
    })
    .join("");
}

function lake(w: number, h: number): string {
  const L = layout(w, h);
  const { u, s, horizon: b, span } = L;
  /* The towers upside down in the water, broken into slices by the swell. */
  const shapes: [number, (ht: number) => number, number][] = [
    [L.willis, (v) => (v > 60 ? 5.6 : 8.4), 84],
    [L.gilded, (v) => (v > 33 ? 3 : 5.4), 48],
    [L.diamond, () => 6, 44],
    [L.ripple, () => 5.6, 50],
    [L.taper, taperHalf, 68],
    ...mids(w).map((m): [number, (ht: number) => number, number] => [m.x, () => m.wd / 2 / u, m.ht]),
  ];
  let refl = "";
  shapes.forEach(([x, half, ht], i) => {
    const len = Math.min(ht * u * 0.72, span * 0.8);
    const cuts = Math.max(3, Math.round(len / (1.7 * s)));
    for (let k = 0; k < cuts; k++) {
      const f = k / cuts;
      const hw = half(f * ht) * u * (1 - 0.12 * f);
      const y = b + f * len;
      refl += box(x - hw + (rnd(i * 31 + k) - 0.5) * 1.6 * s * (0.3 + f), y, hw * 2, (len / cuts) * (0.92 - 0.45 * f));
    }
  });
  /* The swell: thin strokes, blue all over, and rose where the horizon still lies on the water. */
  let blue = "";
  let rose = "";
  for (let i = 0; i < 64; i++) {
    const f = Math.pow((i + 0.5) / 64, 1.35);
    const y = b + 1.5 + f * (h - b);
    const len = (0.04 + rnd(i + 950) * 0.13) * w * (0.4 + f);
    const d = `M${n(rnd(i + 900) * w - len / 2)} ${n(y)}h${n(len)}`;
    if (f < 0.24) rose += d;
    else blue += d;
  }
  return (
    `<rect x="0" y="${n(b)}" width="${n(w)}" height="${n(h - b)}" fill="url(#chicagoLake)"/>` +
    `<path d="${refl}" fill="${C.lakeShadow}" opacity="0.34"/>` +
    `<path d="${rose}" stroke="${C.skyRose}" stroke-width="${n2(0.2 * s)}" stroke-linecap="round" opacity="0.6"/>` +
    `<path d="${blue}" stroke="${C.swell}" stroke-width="${n2(0.24 * s)}" stroke-linecap="round" opacity="0.4"/>` +
    /* Each light's long soft column, then its broken strokes. */
    sources(w, h)
      .map((q) => `<ellipse cx="${n(q.x)}" cy="${n(b + span * q.reach * 0.36)}" rx="${n(q.half * s * 1.5)}" ry="${n(span * q.reach * 0.5)}" fill="url(#chicagoColumn)" opacity="0.6"/>`)
      .join("") +
    `<g opacity="0.55">${gleams(w, h, null)}</g>`
  );
}

/* Where a glint catches on the open lake, clear of the pier, the boat's lane and the grasses. */
export function glints(w: number, h: number): { x: number; y: number; size: number }[] {
  const { s, horizon: b, span, gilded: gx, taper: tx, wheel: q } = layout(w, h);
  return [
    { x: gx + s, y: b + span * 0.3, size: 5 * s },
    { x: tx - s, y: b + span * 0.72, size: 6 * s },
    { x: q.x + 2 * s, y: b + span * 0.62, size: 6.5 * s },
    { x: w * 0.47, y: b + span * 0.8, size: 5 * s },
  ];
}

/* ---------- The pier and its wheel ---------- */

function pier(w: number, h: number): string {
  const { s, deck, wheel: q } = layout(w, h);
  const x0 = w * 0.635;
  const X = (v: number) => x0 + v * s;
  const Y = (v: number) => deck - v * s;
  let piles = "";
  for (let x = x0 + s; x < w; x += 1.9 * s) piles += box(x, deck + 0.6 * s, 0.5 * s, 1.5 * s);
  /* The hall at the pier's end, with its two square towers and long arched roof, then the low sheds running back to shore. */
  const hall = box(X(1.2), Y(3.4), 9.4 * s, 3.4 * s) + box(X(0.8), Y(5.6), 1.9 * s, 5.6 * s) + box(X(9.1), Y(5.6), 1.9 * s, 5.6 * s) + box(X(0.5), Y(6.1), 2.5 * s, 0.6 * s) + box(X(8.8), Y(6.1), 2.5 * s, 0.6 * s);
  const vault = `M${n(X(2.7))} ${n(Y(3.3))}Q${n(X(5.9))} ${n(Y(6.4))} ${n(X(9.1))} ${n(Y(3.3))}Z`;
  const sheds = box(X(11), Y(2.2), w - X(11) + 2, 2.2 * s);
  let win = "";
  for (let k = 0; k < 5; k++) win += `M${n(X(3.2 + k * 1.2))} ${n(Y(0.5))}v${n(-1.5 * s)}a${n2(0.32 * s)} ${n2(0.32 * s)} 0 0 1 ${n(0.64 * s)} 0v${n(1.5 * s)}z`;
  for (let x = X(11.9); x < w; x += 1.35 * s) win += box(x, Y(1.5), 0.7 * s, 0.8 * s);
  win += box(X(1.5), Y(4.9), 0.5 * s, 0.9 * s) + box(X(9.8), Y(4.9), 0.5 * s, 0.9 * s);
  let lamps = "";
  for (let x = x0 - 0.4 * s; x < w; x += 2.3 * s) lamps += `<circle cx="${n(x)}" cy="${n(deck + 0.15 * s)}" r="${n2(0.3 * s)}"/>`;
  return (
    /* The dark of the pier on the water under it. */
    `<rect x="${n(x0 - s)}" y="${n(deck + 0.6 * s)}" width="${n(w - x0 + s + 1)}" height="${n(1.8 * s)}" fill="${C.black}" opacity="0.6"/>` +
    `<path d="${piles}" fill="${C.black}"/>` +
    `<circle cx="${n(q.x)}" cy="${n(q.y)}" r="${n(q.r * 1.55)}" fill="url(#chicagoLamp)" opacity="0.6"/>` +
    `<path d="${hall}${sheds}" fill="${C.pier}"/>` +
    `<path d="${vault}" fill="${C.pierLit}"/>` +
    `<path d="${win}" fill="${C.window}" opacity="0.95"/>` +
    `<rect x="${n(x0 - s)}" y="${n(deck - 0.1 * s)}" width="${n(w - x0 + s + 1)}" height="${n(0.9 * s)}" fill="${C.pierLit}"/>` +
    `<g fill="${C.gold}">${lamps}</g>`
  );
}

/* The wheel, centered in a box 2r across: twin rims, fine spokes and a ring of lights. Drawn to be turned about its middle. */
export function wheel(r: number): string {
  const R = r * 0.93;
  const at = (a: number, k: number) => `${n2(r + Math.cos(a) * k)} ${n2(r + Math.sin(a) * k)}`;
  const N = 20;
  let spokes = "";
  let cars = "";
  const colors = [C.white, C.gold, C.wheelRose, C.gold, C.wheelTeal];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * 6.28319;
    spokes += `M${at(a, r * 0.1)}L${at(a, R)}`;
    cars += `<circle cx="${n2(r + Math.cos(a) * R)}" cy="${n2(r + Math.sin(a) * R)}" r="${n2(r * 0.062)}" fill="${colors[k % 5]}"/>`;
  }
  const ring = (k: number, sw: number, c: string, o: number) => `<circle cx="${n2(r)}" cy="${n2(r)}" r="${n2(k)}" fill="none" stroke="${c}" stroke-width="${n2(r * sw)}" opacity="${o}"/>`;
  return (
    `<path d="${spokes}" stroke="${C.wheelSpoke}" stroke-width="${n2(Math.max(0.5, r * 0.022))}" opacity="0.8"/>` +
    ring(R, 0.045, C.gold, 0.9) +
    ring(R * 0.84, 0.028, C.wheelSpoke, 0.9) +
    ring(R * 0.46, 0.02, C.wheelSpoke, 0.55) +
    cars +
    `<circle cx="${n2(r)}" cy="${n2(r)}" r="${n2(r * 0.11)}" fill="${C.window}"/>`
  );
}

/* The wheel's legs, which stand in front of it and do not turn. */
function legs(w: number, h: number): string {
  const { s, deck, wheel: q } = layout(w, h);
  const d = `M${n(q.x - 4.6 * s)} ${n(deck)}L${n(q.x)} ${n(q.y)}L${n(q.x + 4.6 * s)} ${n(deck)}`;
  return (
    `<path d="${d}" fill="none" stroke="${C.pier}" stroke-width="${n2(0.85 * s)}" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${C.wheelSpoke}" stroke-width="${n2(0.34 * s)}" stroke-linejoin="round" opacity="0.9"/>` +
    `<circle cx="${n(q.x)}" cy="${n(q.y)}" r="${n2(0.62 * s)}" fill="${C.white}"/>`
  );
}

/* ---------- The boat ---------- */

/* The sailboat, bow to the right, in a box 12 by 20 units with its waterline at 12: two pale sails, a lamp at the masthead and its light on the water. */
export const BOAT = { wd: 12, ht: 20, line: 12 } as const;
export function boat(s: number): string {
  const X = (v: number) => n(v * s);
  const P = (x: number, y: number) => `${X(x)} ${X(y)}`;
  return (
    `<circle cx="${X(5.6)}" cy="${X(1.7)}" r="${X(1.7)}" fill="${C.window}" opacity="0.2"/>` +
    `<path d="M${P(5.6, 1.7)}V${X(11)}" stroke="${C.sailShade}" stroke-width="${n2(0.2 * s)}"/>` +
    `<path d="M${P(5.3, 2.4)}Q${P(4.6, 7)} ${P(1.6, 10.1)}L${P(5.3, 10.1)}Z" fill="${C.sailShade}"/>` +
    `<path d="M${P(5.9, 2.8)}Q${P(8.8, 6.4)} ${P(10.2, 10.3)}Q${P(7.8, 9.7)} ${P(5.9, 10.2)}Z" fill="${C.sail}"/>` +
    `<path d="M${P(1.4, 10.6)}L${P(11, 10.5)}Q${P(10.1, 12)} ${P(8.6, 12)}L${P(2.8, 12)}Q${P(1.8, 11.8)} ${P(1.4, 10.6)}Z" fill="${C.black}"/>` +
    `<path d="M${P(1.5, 10.7)}L${P(10.8, 10.6)}" stroke="${C.rim}" stroke-width="${n2(0.2 * s)}"/>` +
    `<path d="M${P(3, 12.5)}h${X(5.6)}M${P(4, 13.5)}h${X(4.6)}M${P(3.8, 14.6)}h${X(3.4)}M${P(5, 15.8)}h${X(2.6)}" stroke="${C.sail}" stroke-width="${n2(0.32 * s)}" stroke-linecap="round" opacity="0.4"/>` +
    `<path d="M${P(5, 17)}h${X(1.3)}M${P(5.3, 18.4)}h${X(0.9)}" stroke="${C.window}" stroke-width="${n2(0.34 * s)}" stroke-linecap="round" opacity="0.7"/>` +
    `<circle cx="${X(5.6)}" cy="${X(1.7)}" r="${X(0.42)}" fill="${C.window}"/>`
  );
}

/* ---------- The near shore ---------- */

/* One blade of grass, a thin curved sliver from (x, y), ht tall, leaning by `lean`. */
function blade(x: number, y: number, ht: number, lean: number, t: number): string {
  return `M${n(x - t)} ${n(y)}Q${n(x - t * 0.4 + lean * 0.2)} ${n(y - ht * 0.6)} ${n(x + lean)} ${n(y - ht)}Q${n(x + t * 0.9 + lean * 0.3)} ${n(y - ht * 0.55)} ${n(x + t)} ${n(y)}Z`;
}

function shore(w: number, h: number): string {
  const { s, foot } = layout(w, h);
  /* Courses of great stone blocks stepping down into the lake from the left. */
  const courses: [number, number][] = [
    [foot - 5.2 * s, 27],
    [foot - 2.8 * s, 41],
    [foot - 0.4 * s, 57],
  ];
  /* And on down to the foot of the window, for the screens where the tab bar floats over it. */
  for (let y = foot + 5 * s, reach = 66; y < h; y += 5.4 * s, reach += 9) courses.push([y, reach]);
  let out = "";
  courses.forEach(([y, reach], i) => {
    const x1 = reach * s;
    const ht = i < 2 ? 2.6 * s : h - y;
    out += `<path d="M-2 ${n(y)}H${n(x1 - 0.5 * s)}L${n(x1)} ${n(y + 0.7 * s)}V${n(y + ht)}H-2Z" fill="url(#chicagoRock)"/>`;
    /* Each block's top edge, lit by the sky, and the joints between blocks. */
    let edge = "";
    let joint = "";
    let x = -2;
    for (let k = 0; x < x1 - s; k++) {
      const wd = Math.min((7 + rnd(k + i * 20 + 700) * 5) * s, x1 - x);
      edge += `M${n(x + 0.3 * s)} ${n(y + 0.2 * s)}h${n(wd - 0.9 * s)}`;
      joint += `M${n(x + wd)} ${n(y + 0.3 * s)}v${n(Math.min(ht, i < 2 ? 2.4 * s : 5.1 * s))}`;
      x += wd;
    }
    out += `<path d="${edge}" stroke="${C.rockEdge}" stroke-width="${n2(0.36 * s)}" stroke-linecap="round" opacity="0.85"/>`;
    out += `<path d="${joint}" stroke="${C.black}" stroke-width="${n2(0.28 * s)}" opacity="0.6"/>`;
    /* The lake's edge against the end of the course. */
    out += `<path d="M${n(x1 - 0.4 * s)} ${n(y + 2.5 * s)}h${n(3.4 * s)}M${n(x1 + 0.6 * s)} ${n(y + 3.2 * s)}h${n(4.4 * s)}" stroke="${C.swell}" stroke-width="${n2(0.26 * s)}" stroke-linecap="round" opacity="0.7"/>`;
  });
  return out;
}

function grasses(w: number, h: number): string {
  const { s, foot } = layout(w, h);
  let back2 = "";
  let front2 = "";
  let lit = "";
  let heads = "";
  let stems = "";
  /* Tallest at the very edge of the screen, dying away along the stones. */
  for (let k = 0; k < 74; k++) {
    const f = Math.pow(rnd(k + 1200), 1.35);
    const x = (-1 + f * 31) * s;
    const y = foot - (4.8 - f * 4.4) * s + 0.5 * s;
    const ht = (18 - f * 12.5) * s * (0.5 + rnd(k + 1300) * 0.55);
    const lean = (0.6 + rnd(k + 1400) * 4.2 - (k % 5 === 0 ? 2.4 : 0)) * s * (1 - f * 0.4);
    const d = blade(x, y, ht, lean, (0.24 + rnd(k + 1500) * 0.16) * s);
    if (k % 3 === 0) back2 += d;
    else if (k % 3 === 1) front2 += d;
    else lit += d;
  }
  /* Tall stems with feathery seed heads, and a few coneflowers past their bloom. */
  const plumes: [number, number, number][] = [
    [1.5, 23, 3.4],
    [5, 26, 5.2],
    [8.6, 20.5, 4.6],
    [12.5, 17, 4.4],
    [17, 12.5, 3.8],
    [22, 9.4, 3],
  ];
  plumes.forEach(([x, ht, lean], k) => {
    const x0 = x * s;
    const y0 = foot - 3 * s;
    const tx = x0 + lean * s;
    const ty = y0 - ht * s;
    stems += `M${n(x0)} ${n(y0)}Q${n(x0 + lean * 0.15 * s)} ${n(y0 - ht * 0.6 * s)} ${n(tx)} ${n(ty)}`;
    /* The head: pairs of small seeds set along the last of the stem. */
    for (let j = 0; j < 9; j++) {
      const t = j / 9;
      const hx = tx - lean * 0.34 * s * t;
      const hy = ty + ht * 0.3 * s * t;
      const l = (0.7 + 1.15 * Math.sin((t + 0.12) * 2.7)) * s;
      const side = (j + k) % 2 ? 1 : -1;
      heads += `M${n(hx)} ${n(hy)}q${n(side * l * 0.75)} ${n(-l * 0.25)} ${n(side * l * 0.8 + 0.35 * s)} ${n(-l * 1.15)}q${n(-side * l * 0.65)} ${n(l * 0.25)} ${n(-side * l * 0.8 - 0.35 * s)} ${n(l * 1.15)}z`;
    }
  });
  let cones = "";
  for (const [x, ht, lean] of [
    [3.4, 14.5, -0.6],
    [10.6, 12.4, 1.4],
    [15.2, 9, 1],
  ]) {
    const tx = (x + lean) * s;
    const ty = foot - (3 + ht) * s;
    stems += `M${n(x * s)} ${n(foot - 3 * s)}Q${n((x + lean * 0.2) * s)} ${n(ty + ht * 0.5 * s)} ${n(tx)} ${n(ty)}`;
    /* Drooping petals under a round cone. */
    cones += `<path d="M${n(tx - 0.4 * s)} ${n(ty)}q${n(-1.5 * s)} ${n(0.2 * s)} ${n(-1.7 * s)} ${n(1.9 * s)}q${n(1.2 * s)} ${n(-0.4 * s)} ${n(1.7 * s)} ${n(-1.5 * s)}q${n(0.1 * s)} ${n(1.5 * s)} ${n(0.4 * s)} ${n(2.1 * s)}q${n(0.5 * s)} ${n(-0.8 * s)} ${n(0.4 * s)} ${n(-2.1 * s)}q${n(0.6 * s)} ${n(1.2 * s)} ${n(1.8 * s)} ${n(1.4 * s)}q${n(-0.3 * s)} ${n(-1.6 * s)} ${n(-1.8 * s)} ${n(-1.8 * s)}z" fill="${C.cone}"/><ellipse cx="${n(tx)}" cy="${n(ty - 0.15 * s)}" rx="${n(0.85 * s)}" ry="${n(0.7 * s)}" fill="${C.seed}"/>`;
  }
  return (
    `<path d="${back2}" fill="${C.grassDeep}"/>` +
    `<path d="${stems}" fill="none" stroke="${C.grassLit}" stroke-width="${n2(0.24 * s)}" stroke-linecap="round"/>` +
    `<path d="${heads}" fill="${C.seed}" opacity="0.92"/>` +
    cones +
    `<path d="${front2}" fill="${C.grass}"/>` +
    `<path d="${lit}" fill="${C.grassLit}" opacity="0.85"/>`
  );
}

/* ---------- The whole ---------- */

/* Everything behind the wheel and the boat. */
export function back(w: number, h: number): string {
  return defs(w, h) + sky(w, h) + skyline(w, h) + lake(w, h) + pier(w, h);
}

/* What stands in front of them: the wheel's legs, and the near shore with its grasses. */
export function front(w: number, h: number): string {
  return `<defs><linearGradient id="chicagoRock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.rockLit}"/><stop offset="1" stop-color="${C.rock}"/></linearGradient></defs>` + legs(w, h) + shore(w, h) + grasses(w, h);
}

/* Where the boat rests in a still picture: its place across the window, and its size against the drawing's unit. */
export const BOAT_REST = 0.52;
export const BOAT_SIZE = 0.62;

/* The whole picture at rest: some of the windows lit, the wheel standing, the boat out on the lake. */
export function scenery(w: number, h: number): string {
  const { s, lane, wheel: q } = layout(w, h);
  const bs = s * BOAT_SIZE;
  let lit = "";
  for (let g = 0; g < LIGHT_GROUPS; g++) lit += lights(w, h, g);
  return (
    back(w, h) +
    `<g opacity="0.6">${lit}</g>` +
    `<g transform="translate(${n(q.x - q.r)} ${n(q.y - q.r)})">${wheel(q.r)}</g>` +
    `<g transform="translate(${n(BOAT_REST * w - (BOAT.wd * bs) / 2)} ${n(lane - BOAT.line * bs)})">${boat(bs)}</g>` +
    front(w, h)
  );
}

/*
  The celebration's wave, one band of the skyline at a time: every window in
  the band alight with a warm bloom behind it, the crowns shining, and the
  band's light bright on the lake.
*/
export function wave(w: number, h: number, k: number): string {
  const L = layout(w, h);
  const { u, horizon: b, span } = L;
  const x0 = (k / WAVE_BANDS) * w;
  const x1 = ((k + 1) / WAVE_BANDS) * w;
  const ps = windows(w, h, true).filter((p) => p.x >= x0 && p.x < x1);
  const cx = (x0 + x1) / 2;
  const r = w / WAVE_BANDS;
  const crowns = [
    { x: L.willis, y: 84 },
    { x: L.gilded, y: 47 },
    { x: L.diamond, y: 44 },
    { x: L.ripple, y: 50 },
    { x: L.taper, y: 66 },
  ].filter((c) => c.x >= x0 && c.x < x1);
  return (
    `<defs><radialGradient id="chicagoWave${k}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.gold}" stop-opacity="0.26"/><stop offset="0.5" stop-color="${C.gold}" stop-opacity="0.09"/><stop offset="1" stop-color="${C.gold}" stop-opacity="0"/></radialGradient></defs>` +
    `<ellipse cx="${n(cx)}" cy="${n(b - 16 * u)}" rx="${n(r)}" ry="${n(34 * u)}" fill="url(#chicagoWave${k})"/>` +
    `<ellipse cx="${n(cx)}" cy="${n(b + span * 0.26)}" rx="${n(r * 0.8)}" ry="${n(span * 0.3)}" fill="url(#chicagoWave${k})"/>` +
    crowns.map((c) => `<ellipse cx="${n(c.x)}" cy="${n(b - c.y * u)}" rx="${n(14 * u)}" ry="${n(11 * u)}" fill="url(#chicagoWave${k})"/>`).join("") +
    panes(ps, u, 1.12) +
    gleams(w, h, null, x0, x1)
  );
}
