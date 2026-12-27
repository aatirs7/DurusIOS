import { SCENE_ART } from "../../theme/tokens";

/*
  Lantern night: the still scenery, as SVG markup for a w by h window.
  Pure: no React, no colors of its own (SCENE_ART.lanterns in theme/tokens).

  An evening street in an old souk. Across the top, two cords of pierced
  brass fanous lanterns swag in from the top corners, a nearer cord and a
  farther, higher one on each side. Along the foot runs a stone arcade in the
  Cairo manner: striped (ablaq) pointed arches over warmly lit shops, stepped
  crenellations on the parapet, a fanous hanging in every arch and a small
  one on a bracket at every pier. Beyond the arcade the old city stands dark
  against the deep blue night: domes, roofs and a tall minaret, under a warm
  haze the souk throws up into the sky.

  scenery() draws every lantern unlit: dark glass, brass frames. Each lamp's
  light (its lit glass, its halo, the pool it throws) is a separate layer,
  light(), in its own small box so the scene file can kindle and breathe each
  one on its own. lights() is all of them at once, for a still picture.
*/
const A = SCENE_ART.lanterns;

const n = (v: number) => v.toFixed(1);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/* A fixed scatter: the same value for the same k every time. */
const rnd = (k: number, m: number, p: number) => ((k * m) % p) / p;

type GlassName = "ruby" | "emerald" | "sapphire" | "amber";

export type Lamp = {
  /* Center line and the top of the hanging ring. */
  x: number;
  y: number;
  /* Half width of the body; the lantern is about 6s tall. */
  s: number;
  /* The front pane and the side panes. */
  face: GlassName;
  side: GlassName;
  /* Where it hangs from, for its chain. */
  hx: number;
  hy: number;
  /* Hung in an arch (it throws a pool of light below it). */
  pool: number;
  /* The order it is lit in, 0 first, and how far along the strings it sits (0 left, 1 right). */
  order: number;
  along: number;
};

const LIT: Record<GlassName, string> = { ruby: A.rubyLit, emerald: A.emeraldLit, sapphire: A.sapphireLit, amber: A.amberLit };
const GLASS: Record<GlassName, string> = { ruby: A.ruby, emerald: A.emerald, sapphire: A.sapphire, amber: A.amber };
const ROT: GlassName[] = ["ruby", "amber", "emerald", "sapphire"];

/* ---------- layout ---------- */

export function layout(w: number, h: number) {
  const u = clamp(w / 393, 0.8, 1.12);
  /* The arcade: parapet top, cornice, street line. */
  const G = h - 96;
  /* On a short phone the arcade starts higher, so its arches keep their height. */
  const P = Math.min(h * 0.712, G - 118 * u);
  const H = G - P;
  const apex = P + Math.max(26 * u, H * 0.2);
  /* A pointed arch rises about 0.74 of its span; the arch may take half the height, the jambs the rest. */
  const spanMax = (G - H * 0.3 - apex) / 0.742;
  const n = Math.max(clamp(Math.round(w / 100), 3, 5), Math.ceil(w / (spanMax / 0.73)));
  const bay = w / n;
  const pier = bay * 0.27;
  const span = bay - pier;
  const r = span * 0.8;
  const rise = Math.sqrt(r * r - (r - span / 2) * (r - span / 2));
  const spring = apex + rise;
  /* The minaret's tip, the highest thing on the ground, kept under the middle of the screen. */
  const mx = w * 0.73;
  const mTop = Math.max(h * 0.575, P - 106 * u);
  return { u, P, G, n, bay, pier, span, r, rise, apex, spring, mx, mTop };
}

/* A point on a quadratic from a through c to b, at t. */
function quad(a: [number, number], c: [number, number], b: [number, number], t: number): [number, number] {
  const m = 1 - t;
  return [m * m * a[0] + 2 * m * t * c[0] + t * t * b[0], m * m * a[1] + 2 * m * t * c[1] + t * t * b[1]];
}

/* The four cords across the top: a near one and a far one from each corner. */
function cords(w: number, h: number) {
  const near: [[number, number], [number, number], [number, number]] = [
    [-6, h * 0.016],
    [w * 0.2, h * 0.128],
    [w * 0.5, -6],
  ];
  const far: [[number, number], [number, number], [number, number]] = [
    [-6, h * 0.004],
    [w * 0.3, h * 0.072],
    [w * 0.6, -6],
  ];
  const mirror = (c: [number, number][]) => c.map(([x, y]) => [w - x, y] as [number, number]);
  return [
    { pts: far, far: true, right: false },
    { pts: mirror(far) as typeof far, far: true, right: true },
    { pts: near, far: false, right: false },
    { pts: mirror(near) as typeof near, far: false, right: true },
  ];
}

export function lamps(w: number, h: number): Lamp[] {
  const L = layout(w, h);
  const { u } = L;
  const out: Omit<Lamp, "order">[] = [];
  /* Along the top: farther lamps small and high, nearer ones larger and lower, the largest near the corners. */
  let c = 0;
  for (const cord of cords(w, h)) {
    /* A gap over the header's corners: only the cords cross there, so the controls stay clear. */
    const spots = cord.far ? [0.38, 0.58, 0.76] : [0.06, 0.44, 0.62, 0.8];
    spots.forEach((t, i) => {
      const [x, y] = quad(cord.pts[0], cord.pts[1], cord.pts[2], t);
      const s = (cord.far ? 4.6 - i * 0.45 : 8.6 - i * 0.8) * u;
      const drop = (cord.far ? 4 + rnd(i + 3, 7, 5) * 4 : (i === 0 ? 20 : 13 - i * 3) + rnd(i + 2, 11, 7) * 4) * u;
      out.push({ x, y: y + drop, s, face: ROT[(c + 1) % 4], side: ROT[(c + 3) % 4], hx: x, hy: y, pool: 0, along: x / w });
      c++;
    });
  }
  /* The arcade: one in every arch, hung from the apex, and a small one on a bracket at each inner pier. */
  for (let i = 0; i < L.n; i++) {
    const x = (i + 0.5) * L.bay;
    const s = Math.min(8 * u, (L.spring - L.apex) / 6.6);
    out.push({ x, y: L.apex + 9 * u, s, face: ROT[i % 4], side: ROT[(i + 2) % 4], hx: x, hy: L.apex, pool: L.span, along: x / w });
  }
  for (let i = 1; i < L.n; i++) {
    const x = i * L.bay;
    const s = 4.4 * u;
    out.push({ x, y: L.P + 22 * u, s, face: ROT[(i + 1) % 4], side: "amber", hx: x, hy: L.P + 16 * u, pool: 0, along: x / w });
  }
  /* Lit one by one: the arcade first, left to right, then the strings from the corners inward. */
  const arcade = out.filter((l) => l.hy >= L.P).sort((a, b) => a.x - b.x);
  const top = out.filter((l) => l.hy < L.P).sort((a, b) => Math.abs(a.x - w / 2) * -1 - Math.abs(b.x - w / 2) * -1 || a.x - b.x);
  return [...arcade, ...top].map((l, order) => ({ ...l, order }));
}

/* ---------- the fanous ---------- */

/* Panel rows of the body: [top y, bottom y, top half width, bottom half width] in units of s from the ring. */
const ROWS: [number, number, number, number][] = [
  [2.2, 3.9, 0.74, 1.0],
  [4.12, 5.15, 1.0, 0.5],
];

function panels(l: Lamp, fill: (face: boolean) => string): string {
  const { x, y, s } = l;
  const out: string[] = [];
  for (const [t, b, a1, a2] of ROWS) {
    const y1 = y + t * s;
    const y2 = y + b * s;
    const k = 0.42;
    const pts = [
      [-a1, -k * a1, -k * a2, -a2],
      [-k * a1, k * a1, k * a2, -k * a2],
      [k * a1, a1, a2, k * a2],
    ];
    pts.forEach((p, i) => {
      out.push(`<path d="M${n(x + p[0] * s)} ${n(y1)}L${n(x + p[1] * s)} ${n(y1)}L${n(x + p[2] * s)} ${n(y2)}L${n(x + p[3] * s)} ${n(y2)}Z" ${fill(i === 1)}/>`);
    });
  }
  return out.join("");
}

/* The brass between and over the panes: mullions, a pointed arch on the front pane, the bands. */
function frame(l: Lamp, color: string): string {
  const { x, y, s } = l;
  const sw = Math.max(0.6, s * 0.12);
  const d: string[] = [];
  for (const [t, b, a1, a2] of ROWS) {
    const y1 = y + t * s;
    const y2 = y + b * s;
    for (const k of [-0.42, 0.42]) d.push(`M${n(x + k * a1 * s)} ${n(y1)}L${n(x + k * a2 * s)} ${n(y2)}`);
  }
  /* A pointed arch of fretwork on the upper front pane. */
  const ay = y + 2.55 * s;
  const by = y + 3.9 * s;
  const aw = 0.3 * s;
  d.push(`M${n(x - aw)} ${n(by)}L${n(x - aw)} ${n(ay + 0.5 * s)}Q${n(x - aw)} ${n(ay + 0.1 * s)} ${n(x)} ${n(ay)}Q${n(x + aw)} ${n(ay + 0.1 * s)} ${n(x + aw)} ${n(ay + 0.5 * s)}L${n(x + aw)} ${n(by)}`);
  return `<path d="${d.join("")}" stroke="${color}" stroke-width="${n(sw)}" fill="none" stroke-linejoin="round"/>`;
}

/* The lantern as it hangs, unlit: chain, ring, domed cap, collar, dark panes, bands, base and tip. */
function fanous(l: Lamp): string {
  const { x, y, s } = l;
  const sw = Math.max(0.5, s * 0.1);
  const o: string[] = [];
  if (l.hy < y) o.push(`<path d="M${n(l.hx)} ${n(l.hy)}L${n(x)} ${n(y)}" stroke="${A.brassDeep}" stroke-width="${n(Math.max(0.6, s * 0.09))}"/>`);
  o.push(`<circle cx="${n(x)}" cy="${n(y + 0.3 * s)}" r="${n(0.28 * s)}" fill="none" stroke="${A.brass}" stroke-width="${n(sw)}"/>`);
  o.push(`<circle cx="${n(x)}" cy="${n(y + 0.78 * s)}" r="${n(0.17 * s)}" fill="${A.brass}"/>`);
  /* The dome, pierced. */
  o.push(`<path d="M${n(x - 0.78 * s)} ${n(y + 2.02 * s)}Q${n(x - 0.74 * s)} ${n(y + 1.0 * s)} ${n(x)} ${n(y + 0.9 * s)}Q${n(x + 0.74 * s)} ${n(y + 1.0 * s)} ${n(x + 0.78 * s)} ${n(y + 2.02 * s)}Z" fill="${A.brassDeep}" stroke="${A.brass}" stroke-width="${n(sw * 0.8)}"/>`);
  /* The collar and its little corner finials. */
  o.push(`<rect x="${n(x - 0.9 * s)}" y="${n(y + 2.0 * s)}" width="${n(1.8 * s)}" height="${n(0.22 * s)}" fill="${A.brass}"/>`);
  for (const k of [-1, 1]) o.push(`<circle cx="${n(x + k * 0.9 * s)}" cy="${n(y + 1.94 * s)}" r="${n(0.13 * s)}" fill="${A.brass}"/>`);
  /* The panes on a low ember: colored, but only just glowing. */
  o.push(panels(l, (face) => `fill="${GLASS[face ? l.face : l.side]}" opacity="${face ? 0.62 : 0.45}"`));
  o.push(`<ellipse cx="${n(x)}" cy="${n(y + 3.6 * s)}" rx="${n(0.5 * s)}" ry="${n(1.3 * s)}" fill="${A.glow}" opacity="0.28"/>`);
  o.push(frame(l, A.brass));
  /* The waist band. */
  o.push(`<rect x="${n(x - 1.08 * s)}" y="${n(y + 3.9 * s)}" width="${n(2.16 * s)}" height="${n(0.22 * s)}" fill="${A.brass}"/>`);
  /* Base and tip. */
  o.push(`<path d="M${n(x - 0.52 * s)} ${n(y + 5.13 * s)}L${n(x + 0.52 * s)} ${n(y + 5.13 * s)}L${n(x + 0.22 * s)} ${n(y + 5.6 * s)}L${n(x)} ${n(y + 6.05 * s)}L${n(x - 0.22 * s)} ${n(y + 5.6 * s)}Z" fill="${A.brassDeep}" stroke="${A.brass}" stroke-width="${n(sw * 0.7)}"/>`);
  return o.join("");
}

/* Where the light of a lamp sits, in screen space. */
function center(l: Lamp) {
  return { cx: l.x, cy: l.y + 3.5 * l.s, R: l.s * (l.pool ? 6.2 : 6.6) };
}

const halo = (name: GlassName) =>
    `<radialGradient id="lanterns-halo-${name}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.glow}" stop-opacity="0.55"/><stop offset="0.22" stop-color="${LIT[name]}" stop-opacity="0.3"/><stop offset="0.55" stop-color="${GLASS[name]}" stop-opacity="0.11"/><stop offset="1" stop-color="${GLASS[name]}" stop-opacity="0"/></radialGradient>`;
const pool = (name: GlassName) =>
    `<radialGradient id="lanterns-pool-${name}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${LIT[name]}" stop-opacity="0.42"/><stop offset="0.5" stop-color="${GLASS[name]}" stop-opacity="0.16"/><stop offset="1" stop-color="${GLASS[name]}" stop-opacity="0"/></radialGradient>`;
const CORE = `<radialGradient id="lanterns-core" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.core}" stop-opacity="0.95"/><stop offset="0.5" stop-color="${A.glow}" stop-opacity="0.45"/><stop offset="1" stop-color="${A.glow}" stop-opacity="0"/></radialGradient>`;

/* Only the gradients the given lamps paint with. */
function defs(ls: Lamp[]): string {
  const hs = new Set(ls.map((l) => l.face));
  const ps = new Set(ls.filter((l) => l.pool).map((l) => l.face));
  return `<defs>${ROT.filter((g) => hs.has(g)).map(halo).join("")}${ROT.filter((g) => ps.has(g)).map(pool).join("")}${CORE}</defs>`;
}

/* A lamp's light in screen space: halo, pool, lit panes, hot core, the frame over them, the dome's piercings. */
function lightBody(l: Lamp): string {
  const { x, y, s } = l;
  const { cx, cy, R } = center(l);
  const o: string[] = [];
  if (l.pool) {
    /* The pool thrown on the shop floor under the arch, and a wash up the jambs. */
    o.push(`<ellipse cx="${n(x)}" cy="${n(l.y + 13.5 * s)}" rx="${n(l.pool * 0.62)}" ry="${n(4.5 * s)}" fill="url(#lanterns-pool-${l.face})"/>`);
  }
  o.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(R)}" fill="url(#lanterns-halo-${l.face})"/>`);
  o.push(panels(l, (face) => `fill="${LIT[face ? l.face : l.side]}" opacity="${face ? 0.95 : 0.78}"`));
  o.push(`<ellipse cx="${n(x)}" cy="${n(y + 3.6 * s)}" rx="${n(0.85 * s)}" ry="${n(1.9 * s)}" fill="url(#lanterns-core)"/>`);
  o.push(frame(l, A.brassDeep));
  for (const [dx, dy] of [
    [0, 1.25],
    [-0.36, 1.6],
    [0.36, 1.6],
    [-0.16, 1.75],
    [0.16, 1.75],
  ])
    o.push(`<circle cx="${n(x + dx * s)}" cy="${n(y + dy * s)}" r="${n(Math.max(0.35, 0.08 * s))}" fill="${A.glow}"/>`);
  return o.join("");
}

/* The box a lamp's light fills, in screen space. */
export function lightBox(l: Lamp) {
  const { cx, cy, R } = center(l);
  const x0 = Math.floor(Math.min(cx - R, l.pool ? l.x - l.pool * 0.62 : cx - R));
  const y0 = Math.floor(cy - R);
  const x1 = Math.ceil(Math.max(cx + R, l.pool ? l.x + l.pool * 0.62 : cx + R));
  const y1 = Math.ceil(Math.max(cy + R, l.pool ? l.y + 18 * l.s : cy + R));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/* One lamp's light, drawn in its own box (lightBox). */
export function light(l: Lamp): string {
  const b = lightBox(l);
  return `${defs([l])}<g transform="translate(${-b.x} ${-b.y})">${lightBody(l)}</g>`;
}

/* Every lamp's light at once, in screen space. */
export function lights(w: number, h: number): string {
  const ls = lamps(w, h);
  return `${defs(ls)}${ls.map(lightBody).join("")}`;
}

/* A larger, softer bloom for the celebration's flare, in a box 2R across centered on the lamp. */
export function flare(l: Lamp): { x: number; y: number; size: number; xml: string } {
  const { cx, cy, R } = center(l);
  const r = R * 1.35;
  return {
    x: cx - r,
    y: cy - r,
    size: r * 2,
    xml: `<defs>${halo(l.face)}${CORE}</defs><circle cx="${n(r)}" cy="${n(r)}" r="${n(r)}" fill="url(#lanterns-halo-${l.face})"/><circle cx="${n(r)}" cy="${n(r)}" r="${n(r * 0.32)}" fill="url(#lanterns-core)"/>`,
  };
}

/* ---------- the night ---------- */

function stars(w: number, h: number): string {
  const out: string[] = [];
  for (let k = 0; k < 46; k++) {
    const rx = rnd(k + 1, 7919, 97);
    const ry = rnd(k + 1, 104729, 89);
    const rs = rnd(k + 1, 1299709, 83);
    const x = (0.03 + rx * 0.94) * w;
    /* Most between the strings and the words, a faint few through the middle, some low over the city. */
    const zone = k % 5;
    const y = zone < 2 ? (0.06 + ry * 0.12) * h : zone < 4 ? (0.2 + ry * 0.36) * h : (0.56 + ry * 0.07) * h;
    const r = 0.5 + rs * 0.8;
    const o = zone === 2 || zone === 3 ? 0.18 + rs * 0.22 : 0.3 + rs * 0.45;
    out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${r.toFixed(2)}" fill="${A.star}" opacity="${o.toFixed(2)}"/>`);
  }
  return out.join("");
}

/* A dome on a drum, standing on y. */
function dome(x: number, y: number, r: number, drum: number): string {
  const top = y - drum;
  return `M${n(x - r * 1.05)} ${n(y)}L${n(x - r * 1.05)} ${n(top)}L${n(x - r)} ${n(top)}C${n(x - r)} ${n(top - r * 0.9)} ${n(x - r * 0.3)} ${n(top - r * 1.2)} ${n(x)} ${n(top - r * 1.42)}C${n(x + r * 0.3)} ${n(top - r * 1.2)} ${n(x + r)} ${n(top - r * 0.9)} ${n(x + r)} ${n(top)}L${n(x + r * 1.05)} ${n(top)}L${n(x + r * 1.05)} ${n(y)}Z`;
}

/* A Cairene minaret: square shaft, octagonal stage, round stage, each with a balcony, then a pavilion and a bulb. */
function minaret(x: number, base: number, top: number, b: number): string {
  const H = base - top;
  const t = (f: number) => base - H * f;
  const d: string[] = [];
  const rect = (hw: number, y1: number, y2: number) => d.push(`M${n(x - hw)} ${n(y1)}L${n(x + hw)} ${n(y1)}L${n(x + hw)} ${n(y2)}L${n(x - hw)} ${n(y2)}Z`);
  rect(b, t(0.44), base);
  /* Balcony one, on corbels. */
  d.push(`M${n(x - b)} ${n(t(0.44))}L${n(x - b * 1.45)} ${n(t(0.47))}L${n(x + b * 1.45)} ${n(t(0.47))}L${n(x + b)} ${n(t(0.44))}Z`);
  rect(b * 1.45, t(0.495), t(0.47));
  rect(b * 0.78, t(0.7), t(0.495));
  d.push(`M${n(x - b * 0.78)} ${n(t(0.7))}L${n(x - b * 1.2)} ${n(t(0.72))}L${n(x + b * 1.2)} ${n(t(0.72))}L${n(x + b * 0.78)} ${n(t(0.7))}Z`);
  rect(b * 1.2, t(0.74), t(0.72));
  rect(b * 0.58, t(0.85), t(0.74));
  /* The bulb, and a slim finial. */
  d.push(`M${n(x - b * 0.58)} ${n(t(0.85))}C${n(x - b * 0.85)} ${n(t(0.9))} ${n(x - b * 0.5)} ${n(t(0.95))} ${n(x)} ${n(t(0.965))}C${n(x + b * 0.5)} ${n(t(0.95))} ${n(x + b * 0.85)} ${n(t(0.9))} ${n(x + b * 0.58)} ${n(t(0.85))}Z`);
  rect(b * 0.07, top, t(0.965));
  return d.join("");
}

function city(w: number, h: number): string {
  const L = layout(w, h);
  const { u, P } = L;
  const o: string[] = [];
  /* The warm haze over the souk, rising into the night. */
  o.push(`<rect x="0" y="${n(h * 0.52)}" width="${n(w)}" height="${n(P - h * 0.52 + 2)}" fill="url(#lanterns-haze)"/>`);
  /* Far: a low roofline, a dome and a slim minaret, pale with distance. */
  const far: string[] = [];
  far.push(`M0 ${n(P + 2)}L0 ${n(P - 14 * u)}`);
  for (let i = 0; i < 14; i++) {
    const x = (i / 14) * w;
    far.push(`L${n(x)} ${n(P - (10 + rnd(i + 1, 37, 13) * 12) * u)}L${n(x + w / 14)} ${n(P - (10 + rnd(i + 1, 37, 13) * 12) * u)}`);
  }
  far.push(`L${n(w)} ${n(P + 2)}Z`);
  o.push(`<path d="${far.join("")}${dome(w * 0.18, P - 18 * u, 15 * u, 8 * u)}${minaret(w * 0.09, P - 10 * u, Math.max(h * 0.6, P - 70 * u), 4.2 * u)}${dome(w * 0.86, P - 16 * u, 11 * u, 6 * u)}" fill="${A.cityFar}"/>`);
  /* Near: the great dome, the minaret, block roofs with a few lit windows. */
  const near: string[] = [];
  near.push(`M0 ${n(P + 2)}`);
  const roofs = [0, 0.07, 0.15, 0.24, 0.36, 0.5, 0.6, 0.67, 0.8, 0.9, 1.0];
  roofs.forEach((f, i) => {
    const y = P - (4 + rnd(i + 2, 53, 11) * 10) * u;
    near.push(`L${n(f * w)} ${n(y)}L${n((roofs[i + 1] ?? 1) * w)} ${n(y)}`);
  });
  near.push(`L${n(w)} ${n(P + 2)}Z`);
  o.push(`<path d="${near.join("")}${dome(w * 0.42, P - 10 * u, 22 * u, 10 * u)}${minaret(L.mx, P - 6 * u, L.mTop, clamp((P - L.mTop) * 0.068, 4.5 * u, 7.2 * u))}" fill="${A.city}"/>`);
  /* The dome's crescent finial. */
  const fy = P - 10 * u - 10 * u - 22 * u * 1.42;
  o.push(`<path d="M${n(w * 0.42)} ${n(fy)}L${n(w * 0.42)} ${n(fy - 7 * u)}" stroke="${A.city}" stroke-width="${n(1.4 * u)}"/>`);
  for (let i = 0; i < 9; i++) {
    const x = (0.04 + rnd(i + 1, 61, 23) * 0.92) * w;
    if (Math.abs(x - w * 0.42) < 26 * u || Math.abs(x - L.mx) < 10 * u) continue;
    const y = P - (3 + rnd(i + 1, 29, 7) * 3) * u;
    o.push(`<rect x="${n(x)}" y="${n(y - 4 * u)}" width="${n(2.2 * u)}" height="${n(3.2 * u)}" rx="${n(1.1 * u)}" fill="${A.window}" opacity="${(0.4 + rnd(i + 1, 13, 7) * 0.4).toFixed(2)}"/>`);
  }
  /* The minaret's lit balcony windows. */
  const H = P - 6 * u - L.mTop;
  for (const f of [0.6, 0.79]) o.push(`<rect x="${n(L.mx - 1.1 * u)}" y="${n(P - 6 * u - H * f)}" width="${n(2.2 * u)}" height="${n(4 * u)}" rx="${n(1.1 * u)}" fill="${A.window}" opacity="0.7"/>`);
  return o.join("");
}

/* ---------- the arcade ---------- */

/* An arch's opening: straight jambs from the street up to the springing, then two arcs meeting in a point. */
function opening(xl: number, xr: number, spring: number, apex: number, foot: number, r: number): string {
  const cx = (xl + xr) / 2;
  return `M${n(xl)} ${n(foot)}L${n(xl)} ${n(spring)}A${n(r)} ${n(r)} 0 0 1 ${n(cx)} ${n(apex)}A${n(r)} ${n(r)} 0 0 1 ${n(xr)} ${n(spring)}L${n(xr)} ${n(foot)}Z`;
}

/* The striped voussoirs round an arch, alternating light and dark stone (ablaq). */
function voussoirs(xl: number, xr: number, spring: number, r: number, band: number): string {
  const cx = (xl + xr) / 2;
  const light: string[] = [];
  const dark: string[] = [];
  const per = 6;
  for (const side of [-1, 1]) {
    /* Each arc's center sits r in from its own jamb, on the springing line. */
    const ox = side < 0 ? xl + r : xr - r;
    /* The crown is where this arc reaches the center line. */
    const crown = (rr: number) => Math.acos(clamp((side * (cx - ox)) / rr, -1, 1));
    const ai = crown(r);
    const ao = crown(r + band);
    const pt = (rr: number, a: number) => [ox + side * rr * Math.cos(a), spring - rr * Math.sin(a)];
    for (let k = 0; k < per; k++) {
      /* Angles measured up from the springing (0) to the crown. */
      const fi0 = (k / per) * ai;
      const fi1 = ((k + 1) / per) * ai;
      const fo0 = (k / per) * ao;
      const fo1 = ((k + 1) / per) * ao;
      const p = [pt(r, fi0), pt(r, fi1), pt(r + band, fo1), pt(r + band, fo0)];
      const d = `M${p.map((q) => `${n(q[0])} ${n(q[1])}`).join("L")}Z`;
      (k % 2 === 0 ? light : dark).push(d);
    }
  }
  return `<path d="${light.join("")}" fill="${A.stoneLit}" opacity="0.55"/><path d="${dark.join("")}" fill="${A.stoneDark}" opacity="0.8"/>`;
}

/* The shop seen through an arch: a lit back wall, a deeper doorway, a shelf of jars. */
function shop(xl: number, xr: number, spring: number, apex: number, G: number, r: number, u: number, i: number): string {
  const cx = (xl + xr) / 2;
  const span = xr - xl;
  const o: string[] = [];
  o.push(`<path d="${opening(xl, xr, spring, apex, G, r)}" fill="url(#lanterns-inner)"/>`);
  /* A smaller arch at the back: the shop's own door, darker. */
  const dw = span * 0.22;
  const dTop = spring + (G - spring) * 0.2;
  const side = i % 2 === 0 ? -1 : 1;
  const dx = cx + side * span * 0.2;
  o.push(`<path d="M${n(dx - dw)} ${n(G)}L${n(dx - dw)} ${n(dTop)}Q${n(dx - dw)} ${n(dTop - dw * 1.1)} ${n(dx)} ${n(dTop - dw * 1.4)}Q${n(dx + dw)} ${n(dTop - dw * 1.1)} ${n(dx + dw)} ${n(dTop)}L${n(dx + dw)} ${n(G)}Z" fill="${A.innerDeep}" opacity="0.75"/>`);
  /* A low shelf on the other side, with a row of jars. */
  const sx0 = cx - side * span * 0.42;
  const sx1 = cx - side * span * 0.02;
  const lo = Math.min(sx0, sx1);
  const hi = Math.max(sx0, sx1);
  const sy = G - (G - spring) * 0.42;
  const jars: string[] = [];
  jars.push(`M${n(lo)} ${n(sy)}L${n(hi)} ${n(sy)}L${n(hi)} ${n(sy + 1.6 * u)}L${n(lo)} ${n(sy + 1.6 * u)}Z`);
  const count = 3;
  for (let k = 0; k < count; k++) {
    const jx = lo + ((k + 0.5) / count) * (hi - lo);
    const jr = (2.6 + rnd(i * 3 + k + 1, 7, 5) * 1.6) * u;
    const jh = jr * (1.6 + (k % 2) * 0.5);
    jars.push(`M${n(jx - jr * 0.35)} ${n(sy)}C${n(jx - jr * 1.2)} ${n(sy - jh * 0.2)} ${n(jx - jr)} ${n(sy - jh * 0.8)} ${n(jx - jr * 0.3)} ${n(sy - jh * 0.85)}L${n(jx - jr * 0.3)} ${n(sy - jh)}L${n(jx + jr * 0.3)} ${n(sy - jh)}L${n(jx + jr * 0.3)} ${n(sy - jh * 0.85)}C${n(jx + jr)} ${n(sy - jh * 0.8)} ${n(jx + jr * 1.2)} ${n(sy - jh * 0.2)} ${n(jx + jr * 0.35)} ${n(sy)}Z`);
  }
  o.push(`<path d="${jars.join("")}" fill="${A.innerDeep}" opacity="0.85"/>`);
  /* The floor of the shop, a step up from the street. */
  o.push(`<rect x="${n(xl)}" y="${n(G - 5 * u)}" width="${n(span)}" height="${n(5 * u)}" fill="${A.inner}" opacity="0.6"/>`);
  return o.join("");
}

/* A row of stepped Cairene merlons along the parapet. */
function merlons(w: number, P: number, u: number): string {
  const step = 13 * u;
  const mh = 11 * u;
  const mw = 8.4 * u;
  const d: string[] = [];
  const count = Math.ceil(w / step) + 1;
  for (let i = 0; i < count; i++) {
    const x = i * step - step / 2 + (w - Math.floor(w / step) * step) / 2;
    const a = mw / 2;
    const b = mw * 0.3;
    const c = mw * 0.12;
    d.push(`M${n(x - a)} ${n(P)}L${n(x - a)} ${n(P - mh * 0.45)}L${n(x - b)} ${n(P - mh * 0.45)}L${n(x - b)} ${n(P - mh * 0.78)}L${n(x - c)} ${n(P - mh * 0.78)}L${n(x)} ${n(P - mh)}L${n(x + c)} ${n(P - mh * 0.78)}L${n(x + b)} ${n(P - mh * 0.78)}L${n(x + b)} ${n(P - mh * 0.45)}L${n(x + a)} ${n(P - mh * 0.45)}L${n(x + a)} ${n(P)}Z`);
  }
  return `<path d="${d.join("")}" fill="${A.stone}"/>`;
}

function arcade(w: number, h: number): string {
  const L = layout(w, h);
  const { u, P, G, bay, span, r, apex, spring } = L;
  const o: string[] = [];
  o.push(merlons(w, P, u));
  /* The wall, warmer toward the street where the lamps are. */
  o.push(`<rect x="0" y="${n(P)}" width="${n(w)}" height="${n(G - P + 1)}" fill="url(#lanterns-wall)"/>`);
  /* A cornice: a lit band over a row of small dentils. */
  o.push(`<rect x="0" y="${n(P + 4 * u)}" width="${n(w)}" height="${n(3.4 * u)}" fill="${A.cornice}"/>`);
  const dent: string[] = [];
  const dn = Math.ceil(w / (5 * u));
  for (let i = 0; i < dn; i++) dent.push(`M${n(i * 5 * u)} ${n(P + 7.4 * u)}h${n(2.6 * u)}v${n(2.6 * u)}h${n(-2.6 * u)}Z`);
  o.push(`<path d="${dent.join("")}" fill="${A.stoneDark}" opacity="0.8"/>`);
  o.push(`<rect x="0" y="${n(P + 4 * u)}" width="${n(w)}" height="${n(0.9 * u)}" fill="${A.stoneLit}" opacity="0.4"/>`);
  for (let i = 0; i < L.n; i++) {
    const xl = i * bay + (bay - span) / 2;
    const xr = xl + span;
    const band = Math.max(5, span * 0.11);
    /* A frame of light stone round the voussoirs, then the voussoirs, then the opening. */
    o.push(`<path d="${opening(xl - band - 1.6 * u, xr + band + 1.6 * u, spring, apex - band - 2.4 * u, spring + 1, r + band + 1.6 * u)}" fill="${A.stoneDark}" opacity="0.5"/>`);
    o.push(voussoirs(xl, xr, spring, r, band));
    o.push(shop(xl, xr, spring, apex, G, r, u, i));
    /* Light spilling out onto the face of the jambs. */
    o.push(`<rect x="${n(xl - 3 * u)}" y="${n(spring)}" width="${n(3 * u)}" height="${n(G - spring)}" fill="${A.stoneLit}" opacity="0.32"/>`);
    o.push(`<rect x="${n(xr)}" y="${n(spring)}" width="${n(3 * u)}" height="${n(G - spring)}" fill="${A.stoneLit}" opacity="0.32"/>`);
    /* The impost blocks at the springing. */
    for (const x of [xl - 4 * u, xr]) o.push(`<rect x="${n(x)}" y="${n(spring - 1.2 * u)}" width="${n(4 * u)}" height="${n(3.2 * u)}" fill="${A.cornice}"/>`);
  }
  /* The brackets the pier lamps hang from. */
  const br: string[] = [];
  for (let i = 1; i < L.n; i++) {
    const x = i * bay;
    const y = P + 16 * u;
    br.push(`M${n(x)} ${n(y - 4 * u)}L${n(x)} ${n(y)}M${n(x - 4 * u)} ${n(y - 4 * u)}L${n(x + 4 * u)} ${n(y - 4 * u)}`);
  }
  o.push(`<path d="${br.join("")}" stroke="${A.brassDeep}" stroke-width="${n(1.3 * u)}" fill="none" stroke-linecap="round"/>`);
  /* The street. */
  o.push(`<rect x="0" y="${n(G)}" width="${n(w)}" height="${n(h - G)}" fill="${A.street}"/>`);
  o.push(`<rect x="0" y="${n(G)}" width="${n(w)}" height="${n(1.2 * u)}" fill="${A.stoneLit}" opacity="0.3"/>`);
  return o.join("");
}

/* ---------- the top: cords and their lanterns ---------- */

function strings(w: number, h: number, ls: Lamp[]): string {
  const L = layout(w, h);
  const o: string[] = [];
  for (const c of cords(w, h)) {
    const [a, m, b] = c.pts;
    o.push(`<path d="M${n(a[0])} ${n(a[1])}Q${n(m[0])} ${n(m[1])} ${n(b[0])} ${n(b[1])}" stroke="${A.cord}" stroke-width="${n((c.far ? 0.8 : 1.2) * L.u)}" fill="none" opacity="${c.far ? 0.5 : 0.75}"/>`);
    if (c.far) {
      /* The far cord's lamps sit behind the near cord. */
      o.push(...ls.filter((l) => l.hy < L.P && l.s < 5.5 * L.u && l.x < w / 2 === !c.right).map(fanous));
    }
  }
  o.push(...ls.filter((l) => l.hy < L.P && l.s >= 5.5 * L.u).map(fanous));
  return o.join("");
}

export function scenery(w: number, h: number): string {
  const L = layout(w, h);
  const ls = lamps(w, h);
  const defs =
    `<defs>` +
    `<linearGradient id="lanterns-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.haze}" stop-opacity="0"/><stop offset="0.7" stop-color="${A.haze}" stop-opacity="0.12"/><stop offset="1" stop-color="${A.haze}" stop-opacity="0.36"/></linearGradient>` +
    `<linearGradient id="lanterns-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.stone}"/><stop offset="1" stop-color="${A.stoneLow}"/></linearGradient>` +
    `<linearGradient id="lanterns-inner" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.innerDeep}"/><stop offset="0.45" stop-color="${A.inner}"/><stop offset="1" stop-color="${A.innerLit}"/></linearGradient>` +
    `</defs>`;
  return defs + stars(w, h) + city(w, h) + arcade(w, h) + ls.filter((l) => l.hy >= L.P).map(fanous).join("") + strings(w, h, ls);
}
