import { SCENE_ART } from "../../theme/tokens";

/*
  Mughal garden: dawn over a charbagh in India, as SVG markup for a w by h
  window. Pure: no React, no colors of its own (SCENE_ART.mughal in
  theme/tokens).

  Back to front: a rose sky with a low sun rising on the right, thin bands of
  cloud, soft rows of far trees and two small red sandstone pavilions in the
  haze, then the white marble mausoleum on its plinth (great onion dome on a
  drum, four chhatris, four slender minarets, a tall arched iwan), the long
  water channel running toward it down the middle with the building held in
  its water, stone walks, flower beds of marigold and rose, and rows of dark
  cypresses that converge on it. Pierced marble screens (jaali) frame the two
  top corners, very softly. Everything but the screens and the light keeps
  below 60% of the height.
*/
const C = SCENE_ART.mughal;

const n = (v: number) => String(Math.round(v * 10) / 10);
/* A fixed scatter: the same spots every time. */
const rnd = (i: number, seed = 0): number => {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/*
  Where things stand. `u` is the building's unit (a hundredth of its plinth's
  width), `cx` its middle, `by` the line of its foot, `top` its finial. The
  garden is in perspective: `hz` is the horizon, and a thing `L` out from the
  middle (a fraction of the width, measured at the foot of the screen) at
  depth `p` (0 at the horizon, 1 at the foot of the screen) stands at
  cx + L * w * p.
*/
export function layout(w: number, h: number) {
  const by = h * 0.765;
  const u = Math.min((w * 0.5) / 100, (by - h * 0.605) / 97);
  const hz = by - 30 * u;
  const cx = w / 2;
  const depth = (y: number) => (y - hz) / (h - hz);
  const at = (p: number) => hz + p * (h - hz);
  /* The water: its far end just below the plinth, and its half width at depth p. */
  const poolTop = by + 2.2 * u;
  const pool = (p: number) => 0.155 * w * p;
  return { u, cx, by, hz, top: by - 97 * u, depth, at, poolTop, pool };
}

type L = ReturnType<typeof layout>;

/* The diyas of the celebration, along both edges of the water, near ones first. */
export function lamps(w: number, h: number) {
  const g = layout(w, h);
  const p0 = g.depth(g.poolTop + 6 * g.u);
  const p1 = g.depth(h * 0.885);
  const out: { x: number; y: number; s: number; side: number; i: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const p = p1 - (p1 - p0) * Math.pow(i / 6, 0.85);
    for (const side of [-1, 1]) out.push({ x: g.cx + side * (g.pool(p) + 0.012 * w * p), y: g.at(p), s: 0.6 + p * 9, side, i });
  }
  return out;
}

/* Glints on the water: in the channel, mostly where the building lies in it. */
export function glints(w: number, h: number) {
  const g = layout(w, h);
  return [0.18, 0.32, 0.47, 0.6, 0.72, 0.84].map((f, i) => {
    const y = g.poolTop + 4 * g.u + f * (h * 0.89 - g.poolTop - 4 * g.u);
    const half = g.pool(g.depth(y));
    return { x: g.cx + (rnd(i, 3) - 0.5) * half * 1.1, y, reach: half * 0.35, size: 3 + g.depth(y) * 9 };
  });
}

/* ---------- the mausoleum ---------- */

function mausoleum(g: L): string {
  const { u, cx, by } = g;
  const X = (x: number) => cx + x * u;
  const Y = (y: number) => by - y * u;
  const P: string[] = [];
  const rect = (x0: number, x1: number, y0: number, y1: number, fill: string, extra = "") =>
    P.push(`<rect x="${n(X(x0))}" y="${n(Y(y1))}" width="${n((x1 - x0) * u)}" height="${n((y1 - y0) * u)}" fill="${fill}"${extra}/>`);

  /* A pointed Mughal arch: straight sides from `y0` to the spring, drawn up to a soft point at `apex`. */
  const arch = (x: number, r: number, y0: number, spring: number, apex: number) => {
    const rise = apex - spring;
    return (
      `M${n(X(x - r))} ${n(Y(y0))}V${n(Y(spring))}` +
      `C${n(X(x - r))} ${n(Y(spring + rise * 0.55))} ${n(X(x - r * 0.38))} ${n(Y(apex - rise * 0.12))} ${n(X(x))} ${n(Y(apex))}` +
      `C${n(X(x + r * 0.38))} ${n(Y(apex - rise * 0.12))} ${n(X(x + r))} ${n(Y(spring + rise * 0.55))} ${n(X(x + r))} ${n(Y(spring))}V${n(Y(y0))}Z`
    );
  };
  /* An arched niche in a framed panel: the frame in fine inlay, the arch in shadow. */
  const niche = (x: number, r: number, y0: number, y1: number) => {
    P.push(`<rect x="${n(X(x - r - 1))}" y="${n(Y(y1 + 0.9))}" width="${n((r * 2 + 2) * u)}" height="${n((y1 - y0 + 1.8) * u)}" fill="none" stroke="${C.inlay}" stroke-width="${n(0.22 * u)}" opacity="0.7"/>`);
    P.push(`<path d="${arch(x, r, y0, y0 + (y1 - y0) * 0.62, y1)}" fill="url(#mughalArch)"/>`);
  };
  /* An onion dome on a base of half width `r`: it swells past its base, then draws to a point. */
  const onion = (x: number, y0: number, r: number, tall: number, fill = "url(#mughalDome)") => {
    const yy = (f: number) => n(Y(y0 + tall * f));
    const xx = (f: number) => n(X(x + r * f));
    P.push(
      `<path d="M${xx(-1)} ${yy(0)}C${xx(-1.5)} ${yy(0.14)} ${xx(-1.48)} ${yy(0.45)} ${xx(-0.92)} ${yy(0.64)}C${xx(-0.46)} ${yy(0.8)} ${xx(-0.14)} ${yy(0.9)} ${xx(0)} ${yy(1)}` +
        `C${xx(0.14)} ${yy(0.9)} ${xx(0.46)} ${yy(0.8)} ${xx(0.92)} ${yy(0.64)}C${xx(1.48)} ${yy(0.45)} ${xx(1.5)} ${yy(0.14)} ${xx(1)} ${yy(0)}Z" fill="${fill}" stroke="${C.marbleDeep}" stroke-width="${n(0.18 * u)}" stroke-opacity="0.6"/>`,
    );
  };
  /* A plain finial: a thin rod with two small knops. */
  const finial = (x: number, y0: number, tall: number, wgt: number) => {
    P.push(`<path d="M${n(X(x))} ${n(Y(y0))}V${n(Y(y0 + tall))}" stroke="${C.gold}" stroke-width="${n(wgt * u)}" stroke-linecap="round"/>`);
    P.push(`<circle cx="${n(X(x))}" cy="${n(Y(y0 + tall * 0.3))}" r="${n(wgt * 1.5 * u)}" fill="${C.gold}"/>`);
    P.push(`<circle cx="${n(X(x))}" cy="${n(Y(y0 + tall * 0.62))}" r="${n(wgt * 1.1 * u)}" fill="${C.gold}"/>`);
  };
  /* A chhatri: a little open pavilion, a dark opening under an eave, a small dome. */
  const chhatri = (x: number, y0: number, r: number) => {
    rect(x - r * 1.05, x + r * 1.05, y0, y0 + r * 0.28, C.marbleShade);
    rect(x - r, x + r, y0 + r * 0.28, y0 + r * 1.15, "url(#mughalRound)");
    P.push(`<path d="${arch(x, r * 0.32, y0 + r * 0.28, y0 + r * 0.75, y0 + r * 1.02)}" fill="${C.archDeep}" opacity="0.75"/>`);
    for (const s of [-1, 1]) P.push(`<path d="${arch(x + s * r * 0.7, r * 0.16, y0 + r * 0.28, y0 + r * 0.75, y0 + r * 0.98)}" fill="${C.archDeep}" opacity="0.6"/>`);
    rect(x - r * 1.22, x + r * 1.22, y0 + r * 1.15, y0 + r * 1.32, C.marbleDeep);
    onion(x, y0 + r * 1.32, r * 0.86, r * 1.5);
    finial(x, y0 + r * 2.78, r * 0.55, Math.max(0.16, r * 0.05));
  };
  /* A minaret: a tapering shaft, three balconies, a chhatri on top. */
  const minaret = (x: number) => {
    P.push(`<path d="M${n(X(x - 1.95))} ${n(Y(6.8))}L${n(X(x - 1.45))} ${n(Y(49))}L${n(X(x + 1.45))} ${n(Y(49))}L${n(X(x + 1.95))} ${n(Y(6.8))}Z" fill="url(#mughalRound)"/>`);
    for (const b of [19, 32, 45]) {
      const hw = 1.95 - (b / 49) * 0.5;
      rect(x - hw - 0.75, x + hw + 0.75, b - 0.5, b + 0.9, "url(#mughalRound)");
      rect(x - hw - 0.75, x + hw + 0.75, b - 0.8, b - 0.5, C.marbleDeep, ` opacity="0.8"`);
    }
    for (const b of [12.5, 25.5, 38.5]) rect(x - 1.9 + b * 0.01, x + 1.9 - b * 0.01, b, b + 0.25, C.marbleShade);
    chhatri(x, 49, 2.3);
  };

  /* The plinth, a row of blind arches along its face. */
  rect(-51, 51, 0, 7, "url(#mughalPlinth)");
  rect(-51.6, 51.6, 6.6, 7.4, C.marble);
  for (let i = 0; i < 17; i++) {
    const x = -46 + i * (92 / 16);
    P.push(`<path d="${arch(x, 1.5, 1.2, 3.8, 5.4)}" fill="${C.marbleDeep}" opacity="0.55"/>`);
  }
  /* The minarets stand at the plinth's corners, behind the building. */
  for (const s of [-1, 1]) minaret(s * 46.5);

  /* The drum and the great dome. */
  rect(-13.2, 13.2, 38, 51, "url(#mughalRound)");
  rect(-13.6, 13.6, 49.8, 51, C.marbleShade);
  rect(-13.2, 13.2, 44, 44.4, C.inlay, ` opacity="0.6"`);
  onion(0, 51, 13.2, 35);
  /* The lotus crown on the dome and the finial over it. */
  P.push(`<path d="M${n(X(-3.2))} ${n(Y(84.2))}Q${n(X(0))} ${n(Y(88.4))} ${n(X(3.2))} ${n(Y(84.2))}Z" fill="${C.marbleShade}"/>`);
  finial(0, 86, 11, 0.42);

  /* The main block: a front face and the chamfered corners beside it. */
  for (const s of [-1, 1]) {
    P.push(`<path d="M${n(X(s * 22))} ${n(Y(7))}V${n(Y(40))}L${n(X(s * 30))} ${n(Y(40))}V${n(Y(7))}Z" fill="${s < 0 ? C.marbleShade : C.marbleWarm}"/>`);
    for (const [y0, y1] of [
      [9.5, 21.5],
      [24, 36],
    ])
      P.push(`<path d="${arch(s * 26, 2.2, y0, y0 + (y1 - y0) * 0.62, y1)}" fill="url(#mughalArch)" opacity="0.85"/>`);
  }
  rect(-22, 22, 7, 40, "url(#mughalFace)");
  /* The side bays: two niches stacked in each. */
  for (const s of [-1, 1])
    for (const [y0, y1] of [
      [9.5, 21.5],
      [24.5, 36.5],
    ])
      niche(s * 16.5, 3.4, y0, y1);
  /* The parapet and its small pinnacles. */
  rect(-30.4, 30.4, 39.6, 40.6, C.marble);
  for (const x of [-30, -22, 22, 30]) P.push(`<path d="M${n(X(x))} ${n(Y(40.6))}V${n(Y(44.5))}" stroke="${C.marbleShade}" stroke-width="${n(0.7 * u)}" stroke-linecap="round"/>`);

  /* The pishtaq: the tall central frame and the great iwan within it. */
  rect(-11.5, 11.5, 7, 45, C.marble);
  P.push(`<rect x="${n(X(-10.4))}" y="${n(Y(43.9))}" width="${n(20.8 * u)}" height="${n(36.9 * u)}" fill="none" stroke="${C.inlay}" stroke-width="${n(0.32 * u)}" opacity="0.75"/>`);
  P.push(`<path d="${arch(0, 7.6, 7, 28, 40.5)}" fill="${C.marbleShade}"/>`);
  P.push(`<path d="${arch(0, 7, 7, 28, 39.6)}" fill="url(#mughalArch)"/>`);
  /* The doorway at the back of the iwan, and a screened window over it. */
  P.push(`<path d="${arch(0, 3.2, 7, 15, 20)}" fill="${C.archDeep}" opacity="0.8"/>`);
  P.push(`<path d="${arch(0, 2.4, 22.5, 27, 31)}" fill="${C.arch}" opacity="0.8"/>`);
  for (const x of [-11, 11]) P.push(`<path d="M${n(X(x))} ${n(Y(45))}V${n(Y(49.5))}" stroke="${C.marbleShade}" stroke-width="${n(0.8 * u)}" stroke-linecap="round"/>`);

  /* The four chhatris on the roof, the far pair first. */
  for (const s of [-1, 1]) chhatri(s * 19.5, 40.6, 4.6);

  return P.join("");
}

/* The building's own gradients: shared by the building and its reflection. */
function buildingDefs(): string {
  return (
    `<linearGradient id="mughalRound" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.marbleDeep}"/><stop offset="0.3" stop-color="${C.marbleShade}"/><stop offset="0.65" stop-color="${C.marble}"/><stop offset="0.9" stop-color="${C.marbleWarm}"/><stop offset="1" stop-color="${C.marbleShade}"/></linearGradient>` +
    `<linearGradient id="mughalDome" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.marbleDeep}"/><stop offset="0.28" stop-color="${C.marbleShade}"/><stop offset="0.6" stop-color="${C.marble}"/><stop offset="0.86" stop-color="${C.marbleWarm}"/><stop offset="1" stop-color="${C.marbleShade}"/></linearGradient>` +
    `<linearGradient id="mughalFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.marble}"/><stop offset="1" stop-color="${C.marbleWarm}"/></linearGradient>` +
    `<linearGradient id="mughalPlinth" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.marbleShade}"/><stop offset="0.5" stop-color="${C.marbleWarm}"/><stop offset="1" stop-color="${C.marble}"/></linearGradient>` +
    `<linearGradient id="mughalArch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.archDeep}"/><stop offset="1" stop-color="${C.arch}"/></linearGradient>`
  );
}

/* ---------- the far ground ---------- */

/* A soft ridge of treetops across the window, closed down to `base`. */
function treeline(w: number, base: number, crest: (t: number) => number): string {
  const steps = 64;
  const pts = Array.from({ length: steps + 1 }, (_, i) => `${n((w * i) / steps)} ${n(crest(i / steps))}`);
  return `M${pts.join("L")}L${n(w)} ${n(base)}L0 ${n(base)}Z`;
}

/* A small red sandstone pavilion at the garden's far side, three white domes over three arches. */
function pavilion(g: L, x: number, s: number): string {
  const { u, by } = g;
  const X = (v: number) => x + v * u * s;
  const Y = (v: number) => by - v * u * s;
  let out = `<rect x="${n(X(-17))}" y="${n(Y(13))}" width="${n(34 * u * s)}" height="${n(13 * u * s)}" fill="${C.sand}"/>`;
  out += `<rect x="${n(X(-17.6))}" y="${n(Y(13.8))}" width="${n(35.2 * u * s)}" height="${n(1.2 * u * s)}" fill="${C.sandDeep}"/>`;
  for (const a of [-10, 0, 10]) {
    const r = a === 0 ? 3.4 : 2.4;
    out += `<path d="M${n(X(a - r))} ${n(Y(1))}V${n(Y(7.5))}Q${n(X(a - r))} ${n(Y(10.5))} ${n(X(a))} ${n(Y(11.2))}Q${n(X(a + r))} ${n(Y(10.5))} ${n(X(a + r))} ${n(Y(7.5))}V${n(Y(1))}Z" fill="${C.sandDeep}"/>`;
    const d = a === 0 ? 4.6 : 3.2;
    const b = 13.8;
    out += `<path d="M${n(X(a - d))} ${n(Y(b))}C${n(X(a - d * 1.4))} ${n(Y(b + d * 0.7))} ${n(X(a - d * 0.5))} ${n(Y(b + d * 1.25))} ${n(X(a))} ${n(Y(b + d * 1.7))}C${n(X(a + d * 0.5))} ${n(Y(b + d * 1.25))} ${n(X(a + d * 1.4))} ${n(Y(b + d * 0.7))} ${n(X(a + d))} ${n(Y(b))}Z" fill="url(#mughalDome)"/>`;
  }
  for (const a of [-17, 17]) out += `<rect x="${n(X(a - 1))}" y="${n(Y(19))}" width="${n(2 * u * s)}" height="${n(19 * u * s)}" fill="${C.sandDeep}"/>`;
  return out;
}

/* A cypress: a tall slim flame of a tree, shaded away from the sun, a lit edge on the right. */
function cypress(x: number, base: number, tall: number, haze: number): string {
  const hw = tall * 0.075;
  const t = base - tall;
  const shape =
    `M${n(x)} ${n(t)}C${n(x - hw * 0.5)} ${n(t + tall * 0.18)} ${n(x - hw * 1.08)} ${n(t + tall * 0.42)} ${n(x - hw)} ${n(t + tall * 0.7)}` +
    `C${n(x - hw * 0.95)} ${n(t + tall * 0.86)} ${n(x - hw * 0.5)} ${n(base)} ${n(x)} ${n(base)}C${n(x + hw * 0.5)} ${n(base)} ${n(x + hw * 0.95)} ${n(t + tall * 0.86)} ${n(x + hw)} ${n(t + tall * 0.7)}` +
    `C${n(x + hw * 1.08)} ${n(t + tall * 0.42)} ${n(x + hw * 0.5)} ${n(t + tall * 0.18)} ${n(x)} ${n(t)}Z`;
  const lit =
    `M${n(x)} ${n(t)}C${n(x + hw * 0.5)} ${n(t + tall * 0.18)} ${n(x + hw * 1.08)} ${n(t + tall * 0.42)} ${n(x + hw)} ${n(t + tall * 0.7)}` +
    `C${n(x + hw * 0.95)} ${n(t + tall * 0.86)} ${n(x + hw * 0.5)} ${n(base)} ${n(x + hw * 0.2)} ${n(base)}C${n(x + hw * 0.55)} ${n(t + tall * 0.7)} ${n(x + hw * 0.5)} ${n(t + tall * 0.3)} ${n(x)} ${n(t)}Z`;
  let out = `<path d="${shape}" fill="${C.cypressDeep}"/><path d="${lit}" fill="${C.cypressLit}"/>`;
  /* A few darker sprays down the body, so it reads as foliage, not a cutout. */
  if (tall > 40)
    for (let i = 0; i < 3; i++) {
      const yy = t + tall * (0.3 + i * 0.2);
      out += `<path d="M${n(x - hw * 0.6)} ${n(yy)}Q${n(x)} ${n(yy - tall * 0.05)} ${n(x + hw * 0.5)} ${n(yy + tall * 0.02)}" stroke="${C.cypress}" stroke-width="${n(Math.max(0.6, hw * 0.18))}" fill="none" opacity="0.7"/>`;
    }
  if (haze > 0.02) out += `<path d="${shape}" fill="${C.haze}" opacity="${n(haze)}"/>`;
  return out;
}

/* A round shade tree: a soft crown of lobes on a short trunk, lit from the right, paler than the cypresses in front. */
function canopy(x: number, base: number, tall: number, haze: number): string {
  const r = tall * 0.34;
  const cy = base - tall + r * 1.1;
  /* The crown's lobes: x, y, rx, ry, lit or not. */
  const lobes: [number, number, number, number, boolean][] = [
    [-0.45, 0.25, 0.75, 0.6, false],
    [0.45, 0.2, 0.75, 0.62, true],
    [0, -0.3, 0.8, 0.7, false],
    [0.25, -0.45, 0.45, 0.38, true],
  ];
  const e = (l: (typeof lobes)[number], fill: string, op = "") => `<ellipse cx="${n(x + l[0] * r)}" cy="${n(cy + l[1] * r)}" rx="${n(l[2] * r)}" ry="${n(l[3] * r)}" fill="${fill}"${op}/>`;
  let out = `<rect x="${n(x - r * 0.08)}" y="${n(cy)}" width="${n(r * 0.16)}" height="${n(base - cy)}" fill="${C.lawnDeep}"/>`;
  out += lobes.map((l) => e(l, l[4] ? C.lawn : C.lawnDeep)).join("");
  /* Haze laid over each lobe alone, so the distant crowns pale without a halo. */
  if (haze > 0.02) out += lobes.slice(0, 3).map((l) => e(l, C.haze, ` opacity="${n(haze)}"`)).join("");
  return out;
}

/* A band of the garden between lateral lines l0 and l1, from the far end to the foot of the screen. */
function band(g: L, w: number, h: number, l0: number, l1: number, y0: number): string {
  const p0 = g.depth(y0);
  const xs = (l: number, p: number) => g.cx + l * w * p;
  return `M${n(xs(l0, p0))} ${n(y0)}L${n(xs(l1, p0))} ${n(y0)}L${n(xs(l1, 1.05))} ${n(g.at(1.05))}L${n(xs(l0, 1.05))} ${n(g.at(1.05))}Z`;
}

/* ---------- the jaali ---------- */

/* The inner edge of the top left screen: the corner outside a cusped arch, lobe by lobe. */
function jaaliEdge(w: number, h: number) {
  const R = w * 0.4;
  const V = h * 0.19;
  const lobes = 5;
  /* A point on the arch's curve: 0 at the top edge, 1 at the side. */
  const pt = (f: number, k: number) => {
    const a = (f * Math.PI) / 2;
    return [R - R * k * Math.sin(a), V - V * k * Math.cos(a)];
  };
  let edge = `M${n(R)} 0`;
  for (let i = 0; i < lobes; i++) {
    const [mx, my] = pt((i + 0.5) / lobes, 0.86);
    const [ex, ey] = pt((i + 1) / lobes, 1);
    edge += `Q${n(mx)} ${n(my)} ${n(ex)} ${n(ey)}`;
  }
  const cusps = Array.from({ length: lobes - 1 }, (_, i) => pt((i + 1) / lobes, 1));
  return { R, V, edge, cusps, area: `M0 0L${edge.slice(1)}L0 0Z` };
}

/* The top left screen, its lattice clipped to the corner. The right one is its mirror. */
function jaali(w: number, h: number): string {
  const { R, V, edge, cusps, area } = jaaliEdge(w, h);
  /* The lattice: three families of bars, the pattern of a pierced marble screen. */
  const s = Math.max(7, w * 0.022);
  let bars = "";
  const span = R + V * 2;
  for (let i = -Math.ceil(span / s); i <= Math.ceil(span / s); i++) {
    const o = i * s;
    bars += `M${n(o)} 0L${n(o + V * 0.577)} ${n(V)}M${n(o)} 0L${n(o - V * 0.577)} ${n(V)}`;
    if (i >= 0 && o * 0.866 <= V) bars += `M0 ${n(o * 0.866)}L${n(R)} ${n(o * 0.866)}`;
  }
  return (
    `<g clip-path="url(#mughalJaali)">` +
    `<path d="${area}" fill="${C.jaali}" opacity="0.2"/>` +
    `<path d="${bars}" stroke="${C.jaali}" stroke-width="${n(s * 0.24)}" opacity="0.6" fill="none"/>` +
    `<path d="${bars}" stroke="${C.jaaliLine}" stroke-width="${n(s * 0.06)}" opacity="0.5" fill="none" transform="translate(${n(s * 0.08)} ${n(s * 0.08)})"/>` +
    `</g>` +
    `<path d="${edge}" stroke="${C.jaali}" stroke-width="${n(s * 0.9)}" fill="none" opacity="0.75" stroke-linejoin="round"/>` +
    `<path d="${edge}" stroke="${C.jaaliLine}" stroke-width="${n(s * 0.12)}" fill="none" opacity="0.7" transform="translate(${n(s * 0.3)} ${n(s * 0.3)})"/>` +
    cusps.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(s * 0.42)}" fill="${C.jaali}" opacity="0.9"/>`).join("") +
    `<path d="M0 0H${n(w)}" stroke="${C.jaali}" stroke-width="${n(s * 0.9)}" opacity="0.8"/>`
  );
}

function jaaliClip(w: number, h: number): string {
  return `<clipPath id="mughalJaali"><path d="${jaaliEdge(w, h).area}"/></clipPath>`;
}

/* ---------- the whole picture ---------- */

export function scenery(w: number, h: number): string {
  const g = layout(w, h);
  const { u, cx, by, poolTop } = g;
  const sin = Math.sin;
  const sunX = w * 0.76;
  const sunY = by - 62 * u;

  /* The pool's shape, for the clip that holds the reflection. */
  const pf = g.depth(poolTop);
  const poolPath = `M${n(cx - g.pool(pf))} ${n(poolTop)}L${n(cx + g.pool(pf))} ${n(poolTop)}L${n(cx + g.pool(1.05))} ${n(g.at(1.05))}L${n(cx - g.pool(1.05))} ${n(g.at(1.05))}Z`;

  const defs =
    `<defs>` +
    buildingDefs() +
    `<radialGradient id="mughalSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.sun}" stop-opacity="1"/><stop offset="0.08" stop-color="${C.sun}" stop-opacity="0.85"/><stop offset="0.3" stop-color="${C.sunGlow}" stop-opacity="0.45"/><stop offset="1" stop-color="${C.sunGlow}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="mughalAura" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.dawn}" stop-opacity="0.8"/><stop offset="1" stop-color="${C.dawn}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="mughalHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.haze}" stop-opacity="0"/><stop offset="1" stop-color="${C.haze}" stop-opacity="0.9"/></linearGradient>` +
    `<linearGradient id="mughalLawn" gradientUnits="userSpaceOnUse" x1="0" y1="${n(by)}" x2="0" y2="${n(h)}"><stop offset="0" stop-color="${C.lawnLit}"/><stop offset="0.35" stop-color="${C.lawn}"/><stop offset="1" stop-color="${C.lawnDeep}"/></linearGradient>` +
    `<linearGradient id="mughalPath" gradientUnits="userSpaceOnUse" x1="0" y1="${n(by)}" x2="0" y2="${n(h)}"><stop offset="0" stop-color="${C.edge}"/><stop offset="1" stop-color="${C.path}"/></linearGradient>` +
    `<linearGradient id="mughalWater" gradientUnits="userSpaceOnUse" x1="0" y1="${n(poolTop)}" x2="0" y2="${n(h)}"><stop offset="0" stop-color="${C.waterLit}"/><stop offset="0.3" stop-color="${C.water}"/><stop offset="1" stop-color="${C.waterDeep}"/></linearGradient>` +
    `<linearGradient id="mughalDeep" gradientUnits="userSpaceOnUse" x1="0" y1="${n(poolTop)}" x2="0" y2="${n(h * 0.93)}"><stop offset="0" stop-color="${C.water}" stop-opacity="0"/><stop offset="1" stop-color="${C.waterDeep}" stop-opacity="0.55"/></linearGradient>` +
    `<clipPath id="mughalPool"><path d="${poolPath}"/></clipPath>` +
    jaaliClip(w, h) +
    `</defs>`;

  /* The low sun and its warmth, and thin bands of rose cloud. */
  const sky =
    `<circle cx="${n(sunX)}" cy="${n(sunY)}" r="${n(w * 0.55)}" fill="url(#mughalSun)" opacity="0.7"/>` +
    `<ellipse cx="${n(w * 0.12)}" cy="${n(h * 0.33)}" rx="${n(w * 0.4)}" ry="${n(h * 0.007)}" fill="${C.cloudRose}" opacity="0.45"/>` +
    `<ellipse cx="${n(w * 0.95)}" cy="${n(h * 0.29)}" rx="${n(w * 0.36)}" ry="${n(h * 0.006)}" fill="${C.cloud}" opacity="0.5"/>` +
    `<ellipse cx="${n(w * 0.25)}" cy="${n(by - 40 * u)}" rx="${n(w * 0.32)}" ry="${n(h * 0.005)}" fill="${C.cloud}" opacity="0.55"/>` +
    `<ellipse cx="${n(w * 0.86)}" cy="${n(by - 55 * u)}" rx="${n(w * 0.28)}" ry="${n(h * 0.004)}" fill="${C.cloud}" opacity="0.6"/>` +
    `<circle cx="${n(sunX)}" cy="${n(sunY)}" r="${n(Math.max(5, 5.5 * u))}" fill="${C.sun}"/>`;

  /* Far trees in the haze, lower toward the middle so the building stands clear against the sky. */
  const dip = (t: number) => Math.pow(Math.min(1, Math.abs(t - 0.5) * 2.6), 1.6);
  const far =
    `<path d="${treeline(w, by + 2 * u, (t) => by - 6 * u - 20 * u * dip(t) - 3 * u * Math.sqrt(Math.abs(sin(t * 41))) - 1.5 * u * sin(t * 11))}" fill="${C.treeFar}" opacity="0.55"/>` +
    `<path d="${treeline(w, by + 2 * u, (t) => by - 3 * u - 11 * u * dip(t) - 2.6 * u * Math.sqrt(Math.abs(sin(t * 57 + 1))) - 1 * u * sin(t * 9))}" fill="${C.treeMid}" opacity="0.5"/>`;

  /* Warm light in the air behind the building. */
  const aura = `<ellipse cx="${n(cx)}" cy="${n(by - 42 * u)}" rx="${n(70 * u)}" ry="${n(52 * u)}" fill="url(#mughalAura)" opacity="0.4"/>`;

  /* The two pavilions, the garden wall between them, and haze over all the far things. */
  const side = 82 * u;
  const pav = pavilion(g, cx - side, 0.9) + pavilion(g, cx + side, 0.9);
  const wall = `<rect x="0" y="${n(by - 4 * u)}" width="${n(w)}" height="${n(5 * u)}" fill="${C.sand}" opacity="0.85"/><rect x="0" y="${n(by - 4.6 * u)}" width="${n(w)}" height="${n(0.9 * u)}" fill="${C.sandDeep}" opacity="0.8"/>`;
  const veil = `<rect x="0" y="${n(by - 30 * u)}" width="${n(w)}" height="${n(32 * u)}" fill="url(#mughalHaze)" opacity="0.6"/>`;

  /* The building, and its blush of dawn. */
  const house = mausoleum(g);

  /* The ground: lawn, the terrace at the far end, and the water. */
  const ground =
    `<rect x="0" y="${n(by)}" width="${n(w)}" height="${n(h - by)}" fill="url(#mughalLawn)"/>` +
    `<rect x="0" y="${n(by)}" width="${n(w)}" height="${n(poolTop - by + 0.6 * u)}" fill="${C.sand}" opacity="0.8"/>` +
    `<path d="${poolPath}" fill="url(#mughalWater)"/>`;

  /* The building held in the water: the same drawing turned over under a veil of the water's color, with light ripples across it. */
  let ripples = "";
  for (let i = 0; i < 22; i++) {
    const y = poolTop + 3 * u + Math.pow(rnd(i, 5), 1.2) * (h * 0.9 - poolTop);
    const half = g.pool(g.depth(y));
    const len = half * (0.15 + rnd(i, 8) * 0.4);
    const a = (rnd(i, 7) - 0.5) * (half * 1.6 - len);
    ripples += `<path d="M${n(cx + a - len / 2)} ${n(y)}H${n(cx + a + len / 2)}" stroke="${C.waterLit}" stroke-width="${n(0.4 + g.depth(y) * 1.1)}" stroke-linecap="round" opacity="${n(0.3 + rnd(i, 9) * 0.35)}"/>`;
  }
  const reflection =
    `<g clip-path="url(#mughalPool)">` +
    `<g transform="matrix(1 0 0 -0.92 0 ${n(by * 1.92 + 2.2 * u)})">${house}</g>` +
    `<path d="${poolPath}" fill="${C.water}" opacity="0.45"/>` +
    `<path d="${poolPath}" fill="url(#mughalDeep)"/>` +
    ripples +
    `</g>`;

  /* Edges of the water, the walks, the flower beds, the cypress rows. */
  let garden = "";
  for (const s of [-1, 1]) {
    const L0 = 0.155;
    garden += `<path d="${band(g, w, h, s * L0, s * 0.18, poolTop)}" fill="${C.edge}"/>`;
    garden += `<path d="${band(g, w, h, s * 0.18, s * 0.3, poolTop)}" fill="url(#mughalPath)"/>`;
    garden += `<path d="${band(g, w, h, s * 0.31, s * 0.45, poolTop + u)}" fill="${C.lawnDeep}" opacity="0.65"/>`;
    garden += `<path d="${band(g, w, h, s * 0.6, s * 0.62, poolTop + u)}" fill="${C.path}" opacity="0.7"/>`;
  }
  /* Flowers in the beds: marigold and rose, packed tighter in the distance. */
  let flowers = "";
  let k = 0;
  for (const s of [-1, 1])
    for (let i = 0; i < 44; i++) {
      const p = g.depth(poolTop + 2 * u) + Math.pow(rnd(k, 1), 0.8) * (1 - g.depth(poolTop + 2 * u));
      const l = 0.325 + rnd(k, 2) * 0.11;
      const x = cx + s * l * w * p;
      const y = g.at(p);
      const r = 0.6 + p * 3.2;
      flowers += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${k % 3 === 2 ? C.bloom : k % 2 ? C.marigoldDeep : C.marigold}"/>`;
      k++;
    }
  /* The cypresses, far to near, so the near ones stand in front. */
  let trees = "";
  /* Round shade trees beyond the beds, then the cypress rows in front of them. */
  [0.4, 0.52, 0.66, 0.84].forEach((p, i) => {
    for (const s of [-1, 1]) trees += canopy(cx + s * (0.86 + (i % 2) * 0.08) * w * p, g.at(p) + 1, h * 0.16 * p, Math.max(0, 0.6 - p * 0.7));
  });
  [0.4, 0.49, 0.6, 0.74, 0.91, 1.12].forEach((p) => {
    const tall = h * 0.3 * p;
    for (const s of [-1, 1]) trees += cypress(cx + s * 0.47 * w * p, g.at(p) + 1, tall, Math.max(0, 0.6 - p * 0.75));
  });

  const corners = jaali(w, h) + `<g transform="matrix(-1 0 0 1 ${n(w)} 0)">${jaali(w, h)}</g>`;

  return defs + sky + far + aura + pav + wall + veil + house + ground + reflection + garden + flowers + trees + corners;
}

/* The dawn light on the marble, laid over the scenery and faded by the scene: a warm wash over the building and its water. */
export function glow(w: number, h: number): string {
  const g = layout(w, h);
  const { u, cx, by } = g;
  return (
    `<defs><radialGradient id="mughalBlush" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.dawn}" stop-opacity="0.75"/><stop offset="0.55" stop-color="${C.dawn}" stop-opacity="0.3"/><stop offset="1" stop-color="${C.dawn}" stop-opacity="0"/></radialGradient></defs>` +
    `<ellipse cx="${n(cx + 6 * u)}" cy="${n(by - 55 * u)}" rx="${n(42 * u)}" ry="${n(40 * u)}" fill="url(#mughalBlush)"/>` +
    `<ellipse cx="${n(cx + 4 * u)}" cy="${n(by - 20 * u)}" rx="${n(60 * u)}" ry="${n(22 * u)}" fill="url(#mughalBlush)" opacity="0.7"/>` +
    `<ellipse cx="${n(cx)}" cy="${n(by + 40 * u)}" rx="${n(26 * u)}" ry="${n(30 * u)}" fill="url(#mughalBlush)" opacity="0.6"/>`
  );
}
