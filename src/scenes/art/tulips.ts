import { SCENE_ART } from "../../theme/tokens";

/*
  Ottoman tulips: the still scenery, as SVG markup for a w by h window. Pure:
  no React, no colors of its own (SCENE_ART.tulips in theme/tokens).

  Istanbul in spring, back to front: a soft blue morning sky with the sun low
  behind the far shore, the old skyline across the water on its hill (great
  domes cascading down over half domes, pencil thin minarets), soft in the
  haze; the Bosphorus with its light; a low marble parapet banded with Iznik
  tile; and in front, a bed of slender Ottoman tulips, red, crimson and cream,
  with long leaves. The top corners are framed by Iznik tile spandrels, as if
  the view were seen through an arch. Everything keeps below 60% of the
  height but the corner tiles.
*/
const C = SCENE_ART.tulips;

const n = (v: number) => String(Math.round(v * 10) / 10);

export type Kind = "red" | "crimson" | "cream";

export type Tulip = { x: number; y: number; size: number; angle: number; kind: Kind; gx: number; gy: number; front: boolean };

/* `front: false` leaves the front row's heads out, for the scene to lay them on as moving parts. */
export type Opts = { front?: boolean };

/* The tallest minaret, in skyline units; the great dome's finial stands at 33. */
export const TALL = 52;

/*
  Where things stand, shared with the scene's moving parts so they line up at
  every size. Everything is set up from `floor`, the top of the tab bar, so the
  tulips stay in sight on small phones too; the city then sits above the water,
  its minarets kept below 57% of the height and its great dome below 60%.
*/
export function layout(w: number, h: number) {
  const floor = Math.min(h * 0.9, h - 84);
  const parapet = floor - h * 0.115;
  const shore = parapet - h * 0.06;
  const base = shore - h * 0.022;
  /* The skyline's unit: a hundredth of the great mosque's width, more or less. */
  const u = Math.min(w * 0.0042, h * 0.0019, (base - h * 0.57) / TALL);
  return {
    u,
    floor,
    shore,
    parapet,
    mosque: { x: w * 0.33, y: base },
    second: { x: w * 0.79, y: base + h * 0.006 },
  };
}

/* A fixed scatter: the same values every time. */
const rand = (k: number) => {
  const v = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/* The tulip bed: a back row of smaller flowers by the parapet and a front row of taller ones. */
export function bed(w: number, h: number): Tulip[] {
  const { floor } = layout(w, h);
  const out: Tulip[] = [];
  const backKinds: Kind[] = ["red", "crimson", "red", "red", "crimson"];
  const kinds: Kind[] = ["red", "cream", "crimson", "red", "crimson", "cream", "red"];
  const back = 9;
  for (let i = 0; i < back; i++) {
    const t = (i + 0.5) / back;
    const x = w * (0.03 + t * 0.94 + (rand(i) - 0.5) * 0.04);
    out.push({
      x,
      y: floor - h * (0.095 - rand(i + 20) * 0.014),
      size: h * (0.034 + rand(i + 40) * 0.008),
      angle: (rand(i + 60) - 0.5) * 16,
      kind: backKinds[i % backKinds.length],
      gx: x + (rand(i + 80) - 0.5) * w * 0.05,
      gy: floor + h * 0.1,
      front: false,
    });
  }
  const front = 9;
  for (let i = 0; i < front; i++) {
    const t = (i + 0.5) / front;
    const x = w * (-0.01 + t * 1.02 + (rand(i + 100) - 0.5) * 0.03);
    out.push({
      x,
      y: floor - h * (0.052 - rand(i + 120) * 0.022),
      size: h * (0.054 + rand(i + 140) * 0.01),
      angle: (rand(i + 160) - 0.5) * 18,
      kind: kinds[(i + 3) % kinds.length],
      gx: x + (rand(i + 180) - 0.5) * w * 0.06,
      gy: floor + h * 0.14,
      front: true,
    });
  }
  return out;
}

/*
  One Ottoman tulip head, its base at the origin, `s` tall, standing up:
  slender almond petals drawn to needle points, the two side petals flaring a
  little at their tips, as on the Iznik tiles. In four layers, back to front,
  so the side petals can turn outward about the cup as the flower opens.
*/
export function petals(s: number, kind: Kind) {
  const main = kind === "red" ? C.red : kind === "crimson" ? C.crimson : C.cream;
  const deep = kind === "red" ? C.redDeep : kind === "crimson" ? C.crimsonDeep : C.creamShade;
  const P = (px: number, py: number) => `${n(px * s * 0.8)} ${n(py * s)}`;
  const back = (sg: number) => `M${P(0, 0)}C${P(sg * 0.12, -0.2)} ${P(sg * 0.26, -0.55)} ${P(sg * 0.17, -0.9)}C${P(sg * 0.1, -0.62)} ${P(sg * 0.02, -0.4)} ${P(-sg * 0.02, -0.12)}Z`;
  /* A side petal (sg 1 the left one), its shaded inner edge, and on the cream ones a red feather. */
  const side = (sg: number) =>
    `<path d="M${P(sg * 0.03, 0.02)}C${P(-sg * 0.36, -0.05)} ${P(-sg * 0.38, -0.5)} ${P(-sg * 0.3, -0.95)}C${P(-sg * 0.19, -0.64)} ${P(-sg * 0.07, -0.44)} ${P(sg * 0.06, -0.14)}Z" fill="${main}"/>` +
    `<path d="M${P(-sg * 0.3, -0.95)}C${P(-sg * 0.19, -0.64)} ${P(-sg * 0.07, -0.44)} ${P(sg * 0.06, -0.14)}" stroke="${deep}" stroke-width="${n(s * 0.03)}" fill="none" opacity="0.6"/>` +
    (kind === "cream" ? `<path d="M${P(-sg * 0.06, -0.1)}Q${P(-sg * 0.26, -0.45)} ${P(-sg * 0.27, -0.82)}" stroke="${C.red}" stroke-width="${n(s * 0.035)}" fill="none" stroke-linecap="round" opacity="0.7"/>` : "");
  const mid =
    `<path d="M${P(0, 0.03)}C${P(0.27, -0.1)} ${P(0.23, -0.6)} ${P(0, -1.04)}C${P(-0.23, -0.6)} ${P(-0.27, -0.1)} ${P(0, 0.03)}Z" fill="${main}"/>` +
    `<path d="M${P(0, 0.03)}C${P(0.27, -0.1)} ${P(0.23, -0.6)} ${P(0, -1.04)}C${P(0.12, -0.6)} ${P(0.12, -0.2)} ${P(0, 0.03)}Z" fill="${deep}" opacity="0.45"/>` +
    (kind === "cream"
      ? `<path d="M${P(0, -0.1)}C${P(0.07, -0.4)} ${P(0.05, -0.7)} ${P(0, -0.9)}C${P(-0.05, -0.7)} ${P(-0.06, -0.4)} ${P(0, -0.1)}Z" fill="${C.red}" opacity="0.85"/>`
      : `<path d="M${P(0, -0.06)}Q${P(0.05, -0.5)} ${P(0, -0.92)}" stroke="${C.glow}" stroke-width="${n(s * 0.03)}" fill="none" stroke-linecap="round" opacity="0.4"/>`) +
    /* The green cup it sits in. */
    `<path d="M${P(-0.1, -0.02)}Q${P(0, 0.12)} ${P(0.1, -0.02)}Q${P(0, 0.04)} ${P(-0.1, -0.02)}Z" fill="${C.leafDeep}"/>`;
  return { back: `<path d="${back(1)}" fill="${deep}"/><path d="${back(-1)}" fill="${deep}"/>`, left: side(1), right: side(-1), mid };
}

/* How far a side petal turns outward when the flower is fully open, in degrees. */
export const SPLAY = 16;

/* A whole head at (x, y), leaning `angle` degrees, `open` from 0 (as it stands) to 1 (fully open). */
export function head(x: number, y: number, s: number, kind: Kind, angle = 0, open = 0): string {
  const p = petals(s, kind);
  const a = n(open * SPLAY);
  const turn = (sg: number) => (open ? ` transform="rotate(${sg < 0 ? "-" : ""}${a})"` : "");
  return `<g transform="translate(${n(x)} ${n(y)})${angle ? ` rotate(${n(angle)})` : ""}">${p.back}<g${turn(-1)}>${p.left}</g><g${turn(1)}>${p.right}</g>${p.mid}</g>`;
}

/* The soft light behind a fully open head, `r` its radius, centered in a 2r box. */
export function halo(r: number): string {
  return `<defs><radialGradient id="tulipsHalo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.glow}" stop-opacity="0.9"/><stop offset="0.5" stop-color="${C.glow}" stop-opacity="0.35"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient></defs><circle cx="${n(r)}" cy="${n(r)}" r="${n(r)}" fill="url(#tulipsHalo)"/>`;
}

/* A long tulip leaf: a slender blade from the ground, curving over toward its tip, lit on one half. */
function leaf(bx: number, by: number, tx: number, ty: number, wide: number, bend: number): string {
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = bx + dx * 0.45 + nx * bend;
  const my = by + dy * 0.45 + ny * bend;
  const a = `${n(mx + nx * wide)} ${n(my + ny * wide)}`;
  const b = `${n(mx - nx * wide)} ${n(my - ny * wide)}`;
  const m = `${n(mx + nx * wide * 0.1)} ${n(my + ny * wide * 0.1)}`;
  return (
    `<path d="M${n(bx)} ${n(by)}Q${a} ${n(tx)} ${n(ty)}Q${b} ${n(bx)} ${n(by)}Z" fill="${C.leaf}"/>` +
    `<path d="M${n(bx)} ${n(by)}Q${a} ${n(tx)} ${n(ty)}Q${m} ${n(bx)} ${n(by)}Z" fill="${C.leafLight}" opacity="0.85"/>`
  );
}

/* One tulip's stem and leaves (the head is laid on separately). */
function plant(t: Tulip, k: number): string {
  const s = t.size;
  const rad = (t.angle * Math.PI) / 180;
  /* The stem leaves the head along its lean, then bends down to the ground. */
  const cx = t.x - Math.sin(rad) * s * 1.4;
  const cy = t.y + Math.cos(rad) * s * 1.4;
  const stem = `<path d="M${n(t.gx)} ${n(t.gy)}Q${n(cx)} ${n(cy)} ${n(t.x)} ${n(t.y)}" stroke="${C.leaf}" stroke-width="${n(s * 0.07)}" fill="none" stroke-linecap="round"/>`;
  const side = rand(k + 200) > 0.5 ? 1 : -1;
  const reach = s * (1.9 + rand(k + 220) * 0.7);
  const ly = t.gy - s * 0.2;
  const l1 = leaf(t.gx, ly, t.gx + side * s * 0.75, ly - reach * 1.2, s * 0.15, side * s * 0.3);
  const l2 = leaf(t.gx, ly, t.gx - side * s * 1.0, ly - reach * 0.8, s * 0.13, -side * s * 0.35);
  return l2 + stem + l1;
}

/* An Ottoman mosque on the far hill, in haze: cascading domes, half domes and pencil minarets, `u` its unit. */
function mosque(cx: number, base: number, u: number, fill: string, lit: string, minarets: number[][]): string {
  const X = (x: number) => cx + x * u;
  const Y = (y: number) => base - y * u;
  const parts: string[] = [];
  const rect = (x0: number, x1: number, y0: number, y1: number) => parts.push(`<rect x="${n(X(x0))}" y="${n(Y(y1))}" width="${n((x1 - x0) * u)}" height="${n((y1 - y0) * u)}" fill="${fill}"/>`);
  /* A dome or half dome seen from the side: a low arc on its drum, a small lit cap on the sun side, a thin finial. */
  const dome = (x: number, y0: number, r: number, rise: number, tip = true) => {
    parts.push(`<path d="M${n(X(x - r))} ${n(Y(y0))}C${n(X(x - r))} ${n(Y(y0 + rise * 0.75))} ${n(X(x - r * 0.55))} ${n(Y(y0 + rise))} ${n(X(x))} ${n(Y(y0 + rise))}C${n(X(x + r * 0.55))} ${n(Y(y0 + rise))} ${n(X(x + r))} ${n(Y(y0 + rise * 0.75))} ${n(X(x + r))} ${n(Y(y0))}Z" fill="${fill}"/>`);
    parts.push(`<path d="M${n(X(x + r * 0.1))} ${n(Y(y0 + rise * 0.98))}C${n(X(x + r * 0.6))} ${n(Y(y0 + rise * 0.95))} ${n(X(x + r * 0.92))} ${n(Y(y0 + rise * 0.7))} ${n(X(x + r * 0.96))} ${n(Y(y0 + rise * 0.3))}" stroke="${lit}" stroke-width="${n(Math.max(0.5, r * 0.09) * u)}" fill="none" stroke-linecap="round" opacity="0.8"/>`);
    if (tip) parts.push(`<path d="M${n(X(x))} ${n(Y(y0 + rise))}V${n(Y(y0 + rise + Math.max(1.6, r * 0.32)))}" stroke="${fill}" stroke-width="${n(Math.max(0.35, r * 0.05) * u)}" stroke-linecap="round"/>`);
  };
  /* A minaret: a slim shaft, one or two balconies, and a tall pointed cap. */
  const minaret = (x: number, tall: number, balconies: number) => {
    const sw = 1.5;
    rect(x - sw * 0.75, x + sw * 0.75, 0, tall * 0.14);
    rect(x - sw / 2, x + sw / 2, tall * 0.14, tall * 0.84);
    for (let b = 0; b < balconies; b++) {
      const by = tall * (0.56 + b * 0.16);
      parts.push(`<path d="M${n(X(x - sw * 1.05))} ${n(Y(by))}H${n(X(x + sw * 1.05))}L${n(X(x + sw * 0.55))} ${n(Y(by - 1.4))}H${n(X(x - sw * 0.55))}Z" fill="${fill}"/>`);
    }
    parts.push(`<path d="M${n(X(x - sw * 0.62))} ${n(Y(tall * 0.84))}L${n(X(x))} ${n(Y(tall))}L${n(X(x + sw * 0.62))} ${n(Y(tall * 0.84))}Z" fill="${fill}"/>`);
  };

  for (const [x, tall, b] of minarets) minaret(x, tall, b);
  /* The courtyard and the long side wings, low domes along them. */
  rect(-44, 44, 0, 8);
  for (const x of [-38, -31, -24, 24, 31, 38]) dome(x, 8, 3, 2.6, false);
  /* The prayer hall: a tier, the half domes leaning on the drum, the drum with its weight towers, and the great dome. */
  rect(-22, 22, 8, 14);
  for (const s of [-1, 1]) {
    dome(s * 19, 14, 3.2, 3, false);
    dome(s * 12.5, 14, 8.5, 7.5, false);
  }
  rect(-10.5, 10.5, 14, 21);
  for (const s of [-1, 1]) {
    rect(s * 11.2 - 1, s * 11.2 + 1, 18, 24);
    dome(s * 11.2, 24, 1.3, 1.6);
  }
  dome(0, 21, 11, 9.5);
  return parts.join("");
}

/* A soft ridge across the window: sample the crest and close it down to y1. */
function ridge(w: number, y1: number, crest: (t: number) => number): string {
  const steps = 40;
  const pts = Array.from({ length: steps + 1 }, (_, i) => `${n((w * i) / steps)} ${n(crest(i / steps))}`);
  return `M${pts.join("L")}L${n(w)} ${n(y1)}L0 ${n(y1)}Z`;
}

/* A slender cypress, hazy on the far hill. */
function cypress(x: number, base: number, tall: number, fill: string): string {
  const hw = tall * 0.12;
  return `<path d="M${n(x)} ${n(base - tall)}C${n(x + hw * 1.1)} ${n(base - tall * 0.6)} ${n(x + hw)} ${n(base - tall * 0.15)} ${n(x + hw * 0.4)} ${n(base)}H${n(x - hw * 0.4)}C${n(x - hw)} ${n(base - tall * 0.15)} ${n(x - hw * 1.1)} ${n(base - tall * 0.6)} ${n(x)} ${n(base - tall)}Z" fill="${fill}"/>`;
}

/* The left spandrel of the arch the view is framed by; the right one is its mirror. It springs from the screen's edge and leaves the top a third of the way in. */
function arch(w: number, h: number) {
  const k = w / 393;
  const ys = Math.min(h * 0.215, 190 * k);
  const f = ys / (190 * k);
  const curve = `C${n(10 * k)} ${n(80 * k * f)} ${n(60 * k)} ${n(14 * k * f)} ${n(200 * k)} ${n(-34 * k * f)}`;
  return { line: `M${n(-7 * k)} ${n(ys)}${curve}`, area: `M${n(-7 * k)} ${n(ys)}${curve}L${n(-10 * k)} ${n(-40 * k)}L${n(-10 * k)} ${n(ys)}Z`, k, f, ys };
}

/* The Iznik tiling inside a spandrel: a cream ground, a corner medallion, a saz leaf, a rosette, a tulip, buds and scrolling stems. */
function tiles(w: number, h: number): string {
  const { line, area, k, f, ys } = arch(w, h);
  const K = (v: number) => n(v * k);
  const Q = (v: number) => n(v * k * f);
  const parts: string[] = [];
  parts.push(`<path d="${area}" fill="${C.tile}"/>`);
  /* The joints of the tiles, faint. */
  const step = 38 * k;
  let joints = "";
  for (let x = step; x < 130 * k; x += step) joints += `M${n(x)} 0V${n(ys)}`;
  for (let y = step; y < ys; y += step) joints += `M0 ${n(y)}H${K(130)}`;
  parts.push(`<path d="${joints}" stroke="${C.marbleShade}" stroke-width="0.6" opacity="0.55"/>`);
  /* Scrolling stems, cobalt, from the medallion out to each flower. */
  parts.push(
    `<path d="M${K(26)} ${Q(28)}C${K(34)} ${Q(36)} ${K(40)} ${Q(30)} ${K(46)} ${Q(24)}M${K(30)} ${Q(26)}C${K(42)} ${Q(10)} ${K(58)} ${Q(6)} ${K(70)} ${Q(5)}` +
      `M${K(10)} ${Q(40)}C${K(6)} ${Q(56)} ${K(18)} ${Q(64)} ${K(14)} ${Q(88)}M${K(20)} ${Q(34)}C${K(30)} ${Q(44)} ${K(34)} ${Q(52)} ${K(34)} ${Q(60)}" stroke="${C.cobalt}" stroke-width="${K(1.4)}" fill="none" stroke-linecap="round"/>`,
  );
  /* A saz leaf along the top: long and curved, cobalt with a turquoise heart. */
  const saz = (x0: number, y0: number, x1: number, y1: number, b: number, fill: string) =>
    `<path d="M${K(x0)} ${Q(y0)}Q${K((x0 + x1) / 2 + b * 0.2)} ${Q((y0 + y1) / 2 + b)} ${K(x1)} ${Q(y1)}Q${K((x0 + x1) / 2)} ${Q((y0 + y1) / 2 - b * 0.2)} ${K(x0)} ${Q(y0)}Z" fill="${fill}"/>`;
  parts.push(saz(66, 5, 112, 3, 9, C.cobalt));
  parts.push(saz(71, 5, 106, 3.4, 4.5, C.turquoise));
  /* The corner medallion: a quarter of a round rosette, cobalt and turquoise, ringed with coral. */
  parts.push(
    `<circle cx="0" cy="0" r="${K(34)}" fill="${C.cobalt}"/><circle cx="0" cy="0" r="${K(29.5)}" fill="${C.tile}"/><circle cx="0" cy="0" r="${K(27)}" fill="${C.turquoise}"/>` +
      `<circle cx="0" cy="0" r="${K(15)}" fill="${C.cobalt}"/><circle cx="0" cy="0" r="${K(7.5)}" fill="${C.coral}"/>`,
  );
  for (let i = 0; i < 5; i++) {
    const t = ((i + 0.5) / 5) * (Math.PI / 2);
    const cx = Math.cos(t) * 21;
    const cy = Math.sin(t) * 21;
    parts.push(`<ellipse cx="${K(cx)}" cy="${K(cy)}" rx="${K(4.8)}" ry="${K(2.5)}" transform="rotate(${n((t * 180) / Math.PI)} ${K(cx)} ${K(cy)})" fill="${C.tile}"/>`);
  }
  /* The rosette: eight petals round a coral heart. */
  const rx = 52 * k;
  const ry = 21 * k * f;
  const r = 11 * k;
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    const ex = rx + Math.cos(t) * r * 0.62;
    const ey = ry + Math.sin(t) * r * 0.62;
    parts.push(`<ellipse cx="${n(ex)}" cy="${n(ey)}" rx="${n(r * 0.44)}" ry="${n(r * 0.25)}" transform="rotate(${n((t * 180) / Math.PI)} ${n(ex)} ${n(ey)})" fill="${i % 2 ? C.turquoise : C.cobalt}"/>`);
  }
  parts.push(`<circle cx="${n(rx)}" cy="${n(ry)}" r="${n(r * 0.38)}" fill="${C.coral}"/><circle cx="${n(rx)}" cy="${n(ry)}" r="${n(r * 0.15)}" fill="${C.tile}"/>`);
  /* A tulip in coral, outlined in cobalt, rising along the arch. */
  const ts = 24 * k;
  const pet = (sg: number) =>
    `<path d="M${n(sg * 0.05 * ts)} 0C${n(sg * 0.4 * ts)} ${n(-0.08 * ts)} ${n(sg * 0.42 * ts)} ${n(-0.5 * ts)} ${n(sg * 0.33 * ts)} ${n(-0.92 * ts)}C${n(sg * 0.23 * ts)} ${n(-0.6 * ts)} ${n(sg * 0.12 * ts)} ${n(-0.4 * ts)} 0 ${n(-0.1 * ts)}Z" fill="${C.coral}" stroke="${C.cobalt}" stroke-width="${K(1.1)}"/>`;
  parts.push(
    `<g transform="translate(${K(14)} ${Q(92)}) rotate(16)">${pet(-1)}${pet(1)}<path d="M0 ${n(0.04 * ts)}C${n(0.28 * ts)} ${n(-0.1 * ts)} ${n(0.24 * ts)} ${n(-0.6 * ts)} 0 ${n(-1.04 * ts)}C${n(-0.24 * ts)} ${n(-0.6 * ts)} ${n(-0.28 * ts)} ${n(-0.1 * ts)} 0 ${n(0.04 * ts)}Z" fill="${C.coral}" stroke="${C.cobalt}" stroke-width="${K(1.1)}"/><path d="M0 ${n(-0.14 * ts)}V${n(-0.8 * ts)}" stroke="${C.tile}" stroke-width="${K(1.2)}" stroke-linecap="round" opacity="0.8"/></g>`,
  );
  /* Buds and dots along the stems. */
  for (const [bx, by, br, c] of [
    [34, 62, 3.6, C.coral],
    [46, 24, 2.4, C.cobalt],
    [38, 40, 2.2, C.coral],
    [24, 50, 2, C.turquoise],
    [86, 14, 2.2, C.coral],
    [40, 4, 2, C.coral],
  ] as [number, number, number, string][]) {
    parts.push(`<circle cx="${K(bx)}" cy="${Q(by)}" r="${K(br)}" fill="${c}"/>`);
  }
  const body = parts.join("");
  /* The border along the arch: thin coral edges and a cobalt band beaded with cream. */
  const border =
    `<path d="${line}" stroke="${C.coral}" stroke-width="${K(12)}" fill="none"/>` +
    `<path d="${line}" stroke="${C.tile}" stroke-width="${K(9.6)}" fill="none"/>` +
    `<path d="${line}" stroke="${C.cobalt}" stroke-width="${K(7)}" fill="none"/>` +
    `<path d="${line}" stroke="${C.tile}" stroke-width="${K(2)}" fill="none" stroke-dasharray="0.1 ${K(6)}" stroke-linecap="round"/>`;
  return `<g clip-path="url(#tulipsArch)">${body}</g>${border}`;
}

export function scenery(w: number, h: number, o: Opts = {}): string {
  const L = layout(w, h);
  const { u, shore, parapet } = L;
  const sin = Math.sin;
  const { area } = arch(w, h);

  const defs =
    `<defs>` +
    `<clipPath id="tulipsArch"><path d="${area}"/></clipPath>` +
    `<radialGradient id="tulipsSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.sun}" stop-opacity="0.95"/><stop offset="0.2" stop-color="${C.sun}" stop-opacity="0.55"/><stop offset="0.6" stop-color="${C.sun}" stop-opacity="0.15"/><stop offset="1" stop-color="${C.sun}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="tulipsHill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.haze}"/><stop offset="1" stop-color="${C.hazeLit}"/></linearGradient>` +
    `<linearGradient id="tulipsMist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sun}" stop-opacity="0"/><stop offset="0.7" stop-color="${C.sun}" stop-opacity="0.38"/><stop offset="1" stop-color="${C.sun}" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="tulipsWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.waterLight}"/><stop offset="0.35" stop-color="${C.water}"/><stop offset="1" stop-color="${C.waterDeep}"/></linearGradient>` +
    `<linearGradient id="tulipsBed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.leaf}"/><stop offset="0.45" stop-color="${C.leafDeep}"/><stop offset="1" stop-color="${C.bed}"/></linearGradient>` +
    `</defs>`;

  /* The morning sun low behind the far shore, and a few thin veils of cloud. */
  const sky =
    `<circle cx="${n(w * 0.72)}" cy="${n(shore - h * 0.05)}" r="${n(w * 0.62)}" fill="url(#tulipsSun)"/>` +
    `<ellipse cx="${n(w * 0.1)}" cy="${n(h * 0.335)}" rx="${n(w * 0.3)}" ry="${n(h * 0.008)}" fill="${C.cloud}" opacity="0.45"/>` +
    `<ellipse cx="${n(w * 0.92)}" cy="${n(h * 0.31)}" rx="${n(w * 0.26)}" ry="${n(h * 0.007)}" fill="${C.cloud}" opacity="0.4"/>` +
    `<ellipse cx="${n(w * 0.84)}" cy="${n(h * 0.65)}" rx="${n(w * 0.34)}" ry="${n(h * 0.006)}" fill="${C.cloud}" opacity="0.5"/>`;

  /* The farthest hills, pale, then the hill the city stands on. */
  const far = `<path d="${ridge(w, shore, (t) => L.mosque.y - h * (0.012 + 0.012 * sin(t * 4.1 + 0.6) + 0.006 * sin(t * 11 + 2)))}" fill="${C.hazeFar}" opacity="0.8"/>`;
  const hillCrest = (t: number) => L.mosque.y + h * (-0.001 + 0.006 * sin(t * 5.3 + 1.1) + 0.003 * sin(t * 13)) - (Math.exp(-Math.pow((t - 0.33) / 0.16, 2)) * 0.006 + Math.exp(-Math.pow((t - 0.79) / 0.12, 2)) * 0.003) * h;

  /* The city on the hill: two mosques, cypresses and low roofs between them. */
  let city = "";
  for (let i = 0; i < 26; i++) {
    const t = (i + rand(i + 300) * 0.6) / 26;
    const x = t * w;
    const y = hillCrest(t);
    const bw = (8 + rand(i + 320) * 12) * u;
    const bh = (3 + rand(i + 340) * 4) * u;
    city += `<rect x="${n(x - bw / 2)}" y="${n(y - bh)}" width="${n(bw)}" height="${n(bh + h * 0.01)}" fill="${C.hazeDeep}" opacity="0.55"/>`;
  }
  for (const [t, tall] of [
    [0.05, 13],
    [0.09, 10],
    [0.15, 15],
    [0.54, 12],
    [0.58, 16],
    [0.63, 11],
    [0.95, 14],
  ]) {
    city += cypress(t * w, hillCrest(t) + u, tall * u, C.hazeDeep);
  }
  city += mosque(L.second.x, L.second.y, u * 0.72, C.haze, C.hazeLit, [
    [-40, 42, 2],
    [-27, 50, 3],
    [27, 50, 3],
    [40, 42, 2],
  ]);
  city += mosque(L.mosque.x, L.mosque.y, u, C.hazeDeep, C.hazeLit, [
    [-44, 42, 2],
    [-27, 52, 3],
    [27, 52, 3],
    [44, 42, 2],
  ]);
  const hill = `<path d="${ridge(w, shore + 1, hillCrest)}" fill="url(#tulipsHill)"/>`;
  const mist = `<rect x="0" y="${n(shore - h * 0.03)}" width="${n(w)}" height="${n(h * 0.04)}" fill="url(#tulipsMist)"/>`;

  /* The Bosphorus: brighter far off, deeper near, the city's reflection broken into ripples, and lines of light. */
  let water = `<rect x="0" y="${n(shore)}" width="${n(w)}" height="${n(parapet - shore + 2)}" fill="url(#tulipsWater)"/>`;
  for (const [mx, span] of [
    [L.mosque.x, 34 * u],
    [L.second.x, 26 * u],
  ]) {
    for (let r = 0; r < 6; r++) {
      const y = shore + h * 0.004 + r * h * 0.0055;
      const wd = span * (1 - r * 0.12) * (0.8 + rand(r + mx) * 0.4);
      water += `<rect x="${n(mx - wd / 2 + (rand(r + 7 + mx) - 0.5) * 6 * u)}" y="${n(y)}" width="${n(wd)}" height="${n(h * 0.0022)}" rx="${n(h * 0.001)}" fill="${C.hazeDeep}" opacity="${n(0.4 - r * 0.05)}"/>`;
    }
  }
  for (let i = 0; i < 16; i++) {
    const f = rand(i + 400);
    const y = shore + (parapet - shore) * (0.08 + 0.86 * ((i + 0.5) / 16));
    const len = w * (0.05 + f * 0.12) * (0.6 + (y - shore) / (parapet - shore));
    const x = w * rand(i + 420);
    water += `<rect x="${n(x - len / 2)}" y="${n(y)}" width="${n(len)}" height="${n(1 + (y - shore) / (parapet - shore))}" rx="0.6" fill="${C.waterLight}" opacity="${n(0.35 + f * 0.3)}"/>`;
  }
  /* The sun's own path on the water, beneath it. */
  for (let i = 0; i < 7; i++) {
    const y = shore + (parapet - shore) * (0.06 + i * 0.13);
    const len = w * (0.05 + i * 0.022) * (0.7 + rand(i + 440) * 0.6);
    water += `<rect x="${n(w * 0.72 - len / 2 + (rand(i + 460) - 0.5) * w * 0.05)}" y="${n(y)}" width="${n(len)}" height="${n(1.2 + i * 0.25)}" rx="0.8" fill="${C.glint}" opacity="${n(0.75 - i * 0.07)}"/>`;
  }

  /* The marble parapet: a coping, and a band of Iznik tile under it. */
  const cope = h * 0.009;
  const band = h * 0.02;
  let wall =
    `<rect x="0" y="${n(parapet)}" width="${n(w)}" height="${n(cope)}" fill="${C.marble}"/>` +
    `<rect x="0" y="${n(parapet + cope - 1)}" width="${n(w)}" height="1.4" fill="${C.marbleShade}"/>` +
    `<rect x="0" y="${n(parapet + cope)}" width="${n(w)}" height="${n(band)}" fill="${C.cobalt}"/>` +
    `<rect x="0" y="${n(parapet + cope + band - 1.5)}" width="${n(w)}" height="1.5" fill="${C.turquoise}"/>`;
  const cell = band * 1.6;
  const my = parapet + cope + band / 2 - 0.4;
  for (let x = cell / 2, i = 0; x < w + cell; x += cell, i++) {
    const r = band * 0.34;
    wall += `<path d="M${n(x)} ${n(my - r)}L${n(x + r)} ${n(my)}L${n(x)} ${n(my + r)}L${n(x - r)} ${n(my)}Z" fill="${C.tile}"/><circle cx="${n(x)}" cy="${n(my)}" r="${n(r * 0.36)}" fill="${C.coral}"/><circle cx="${n(x + cell / 2)}" cy="${n(my)}" r="${n(r * 0.3)}" fill="${C.turquoiseLight}"/>`;
  }

  /* The garden bed, and the tulips in it: the back row, then the front. */
  const foot = parapet + cope + band;
  let ground = `<path d="${ridge(w, h, (t) => foot + h * 0.003 * sin(t * 9))}" fill="url(#tulipsBed)"/><rect x="0" y="${n(foot)}" width="${n(w)}" height="${n(h * 0.006)}" fill="${C.bed}" opacity="0.5"/>`;
  /* A thick growth of tulip leaves filling the bed, deeper toward the back. */
  for (let i = 0; i < 34; i++) {
    const bx = w * ((i + rand(i + 500)) / 34) * 1.08 - w * 0.04;
    const tall = h * (0.085 + rand(i + 520) * 0.07);
    const lean = (rand(i + 540) - 0.5) * w * 0.12;
    const by = L.floor + h * 0.045;
    const blade = leaf(bx, by, bx + lean, by - tall, h * (0.006 + rand(i + 560) * 0.004), lean * 0.25);
    ground += i % 3 === 0 ? `<g opacity="0.75">${blade}</g>` : blade;
  }
  const flowers = bed(w, h);
  let backRow = "";
  let frontRow = "";
  flowers.forEach((t, k) => {
    const art = plant(t, k) + (o.front === false && t.front ? "" : head(t.x, t.y, t.size, t.kind, t.angle));
    if (t.front) frontRow += art;
    else backRow += art;
  });

  return defs + sky + far + city + hill + water + mist + wall + ground + backRow + frontRow + tiles(w, h) + `<g transform="translate(${n(w)} 0) scale(-1 1)">${tiles(w, h)}</g>`;
}
