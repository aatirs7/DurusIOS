import { SCENE_ART } from "../../theme/tokens";

/*
  Desert night: the still scenery, as SVG markup for a w by h window.
  Pure: no React, no colors of its own (SCENE_ART.desert in theme/tokens).

  Deep night in the open desert outside Dubai. The moon in the top left
  corner, drawn at the real phase it is given, a faint band of the Milky Way
  arching across the upper sky over a field of stars, and along the foot four
  ranges of dunes, far to near, each with a sharp moonlit crest and a slip
  face in shadow. Far off on the second range a small Bedouin tent, a warm
  lamp at its door.

  The scene file lays its moving touches (the lamp's breath, a few stars that
  twinkle, a rare shooting star, the celebration's shower) over the spots
  given by layout(), twinkles(), meteors() and brightStars().
*/
const A = SCENE_ART.desert;

const n = (v: number) => v.toFixed(1);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/* A fixed scatter: the same value for the same k every time. */
const rnd = (k: number, m: number, p: number) => ((k * m) % p) / p;

type Pt = { x: number; y: number };

/* ---------- the moon's phase ---------- */

/* A new moon of 6 Jan 2000, 18:14 UTC, and the mean synodic month. */
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const SYNODIC = 29.530588853;

/* Where in its month the moon is on a date: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(date: Date): number {
  const days = (date.getTime() - NEW_MOON) / 86_400_000;
  return (((days / SYNODIC) % 1) + 1) % 1;
}

/* A thin waxing crescent, for when no date is given. */
export const CRESCENT = 0.12;

/* ---------- where things are ---------- */

export function layout(w: number, h: number) {
  /* The dunes stand from a little under the middle down past the tab bar. */
  const top = h * 0.605;
  const foot = h - 84;
  const bh = foot - top;
  const moon = { x: w * 0.17, y: Math.max(58, h * 0.082), r: clamp(w * 0.05, 15, 22) };
  const ts = clamp(w * 0.15, 44, 64);
  return { top, foot, bh, moon, tent: { x: w * 0.79, s: ts } };
}

/* The Milky Way's spine: a gentle arch from low on the left to high on the right, all above the words. */
function arch(w: number, h: number, t: number): Pt & { a: number } {
  const p0 = { x: -0.1 * w, y: 0.36 * h };
  const p1 = { x: 0.42 * w, y: 0.1 * h };
  const p2 = { x: 1.1 * w, y: 0.03 * h };
  const u = 1 - t;
  const x = u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x;
  const y = u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y;
  const dx = 2 * u * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dy = 2 * u * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  return { x, y, a: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/* The few stars that twinkle: bright ones off the Milky Way, clear of the moon and the glyph. */
export function twinkles(w: number, h: number): { x: number; y: number; r: number }[] {
  return [
    { x: w * 0.43, y: h * 0.045, r: 1.5 },
    { x: w * 0.66, y: h * 0.19, r: 1.4 },
    { x: w * 0.09, y: h * 0.2, r: 1.3 },
    { x: w * 0.88, y: h * 0.25, r: 1.6 },
    { x: w * 0.3, y: h * 0.29, r: 1.2 },
    { x: w * 0.78, y: h * 0.33, r: 1.2 },
  ];
}

/*
  Shooting stars: where each starts, which way it runs (radians, screen
  coordinates), how far, and its tail. The first is the rare one of the still
  screen; all of them make the celebration's shower. All keep above the words.
*/
export function meteors(w: number, h: number): { x: number; y: number; a: number; run: number; tail: number }[] {
  const run = w * 0.32;
  const tail = clamp(w * 0.2, 60, 90);
  return [
    { x: w * 0.82, y: h * 0.07, a: 2.7, run, tail },
    { x: w * 0.6, y: h * 0.04, a: 2.55, run: run * 0.9, tail },
    { x: w * 0.95, y: h * 0.17, a: 2.75, run: run * 0.8, tail: tail * 0.85 },
    { x: w * 0.42, y: h * 0.12, a: 2.6, run: run * 0.75, tail: tail * 0.8 },
    { x: w * 0.74, y: h * 0.22, a: 2.68, run: run * 0.7, tail: tail * 0.75 },
    { x: w * 0.3, y: h * 0.05, a: 2.5, run: run * 0.65, tail: tail * 0.7 },
    { x: w * 1.02, y: h * 0.3, a: 2.8, run: run * 0.8, tail: tail * 0.8 },
  ];
}

/* ---------- pieces ---------- */

/*
  The moon at phase p, lit side to the right while waxing and to the left
  while waning: the lit limb is a half circle, the terminator a half ellipse.
  Kept at least a thin crescent so there is always a moon to see, and drawn
  as a full disc once it is nine tenths lit, where a sliver of shade only
  makes it look egg shaped.
*/
export function moonPath(x: number, y: number, r: number, p: number): string {
  const q = clamp(p, 0.045, 0.955);
  if ((1 - Math.cos(q * Math.PI * 2)) / 2 > 0.9) {
    const arc = (px: number, py: number) => `A${n(r)} ${n(r)} 0 0 1 ${n(px)} ${n(py)}`;
    return `M${n(x)} ${n(y - r)} ${arc(x + r, y)} ${arc(x, y + r)} ${arc(x - r, y)} ${arc(x, y - r)} Z`;
  }
  const waxing = q < 0.5;
  const c = Math.cos(q * Math.PI * 2);
  const rx = Math.max(0.2, Math.abs(c) * r);
  const crescent = c > 0;
  const limb = waxing ? 1 : 0;
  /* Back up the terminator: on the lit side for a crescent, the dark side for a gibbous moon. */
  const back = waxing === crescent ? 0 : 1;
  return `M${n(x)} ${n(y - r)} A${n(r)} ${n(r)} 0 0 ${limb} ${n(x)} ${n(y + r)} A${n(rx)} ${n(r)} 0 0 ${back} ${n(x)} ${n(y - r)} Z`;
}

/* A four point glint, for the bright stars. */
function glint(x: number, y: number, r: number): string {
  const k = r * 0.22;
  return `M${n(x)} ${n(y - r)} Q${n(x + k)} ${n(y - k)} ${n(x + r)} ${n(y)} Q${n(x + k)} ${n(y + k)} ${n(x)} ${n(y + r)} Q${n(x - k)} ${n(y + k)} ${n(x - r)} ${n(y)} Q${n(x - k)} ${n(y - k)} ${n(x)} ${n(y - r)} Z`;
}

function milkyWay(w: number, h: number): string {
  const out: string[] = [];
  /* The glow: soft clouds laid along the arch, wider and brighter toward its middle. */
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const p = arch(w, h, t);
    const swell = 0.6 + 0.4 * Math.sin(t * Math.PI);
    const rx = w * (0.17 + 0.05 * rnd(i + 2, 37, 11));
    const ry = w * 0.075 * swell;
    const o = 0.55 + 0.45 * swell;
    out.push(`<ellipse cx="${n(p.x)}" cy="${n(p.y)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#desert-milk)" opacity="${o.toFixed(2)}" transform="rotate(${n(p.a)} ${n(p.x)} ${n(p.y)})"/>`);
  }
  /* The dark rift down its length, set a little off the spine. */
  for (let i = 1; i <= 8; i++) {
    const t = 0.08 + i * 0.1;
    const p = arch(w, h, t);
    const off = w * 0.012 * (rnd(i, 29, 7) - 0.4);
    const rad = ((p.a + 90) * Math.PI) / 180;
    const x = p.x + Math.cos(rad) * off;
    const y = p.y + Math.sin(rad) * off;
    out.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(w * 0.1)}" ry="${n(w * 0.012)}" fill="url(#desert-rift)" opacity="0.55" transform="rotate(${n(p.a + 3)} ${n(x)} ${n(y)})"/>`);
  }
  /* Its dust of tiny stars, thick near the spine and thinning out. */
  for (let k = 0; k < 120; k++) {
    const t = rnd(k + 1, 7919, 101);
    const p = arch(w, h, t);
    const spread = (rnd(k + 1, 104729, 89) + rnd(k + 5, 15485863, 83) - 1) * w * 0.085;
    const rad = ((p.a + 90) * Math.PI) / 180;
    const x = p.x + Math.cos(rad) * spread;
    const y = p.y + Math.sin(rad) * spread;
    if (x < 0 || x > w || y < 0 || y > h * 0.38) continue;
    const rs = rnd(k + 1, 1299709, 83);
    out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${(0.35 + rs * 0.45).toFixed(2)}" fill="${A.star}" opacity="${(0.3 + rs * 0.45).toFixed(2)}"/>`);
  }
  return out.join("");
}

function stars(w: number, h: number): string {
  const { moon: m } = layout(w, h);
  const out: string[] = [];
  for (let k = 0; k < 84; k++) {
    const zone = k % 7;
    const rx = rnd(k + 1, 7919, 97);
    const ry = rnd(k + 1, 104729, 89);
    const rs = rnd(k + 1, 1299709, 83);
    const x = (0.02 + rx * 0.96) * w;
    /* Most up top, a very faint few through the middle where the words are, and some low over the dunes. */
    const y = zone < 5 ? (0.012 + ry * 0.36) * h : zone === 5 ? (0.38 + ry * 0.16) * h : (0.53 + ry * 0.06) * h;
    if (Math.hypot(x - m.x, y - m.y) < m.r * 2.2) continue;
    const r = zone === 5 ? 0.5 + rs * 0.3 : 0.55 + rs * 0.8;
    const o = zone === 5 ? 0.18 + rs * 0.14 : zone === 6 ? 0.28 + rs * 0.3 : 0.35 + rs * 0.55;
    out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${r.toFixed(2)}" fill="${A.star}" opacity="${o.toFixed(2)}"/>`);
  }
  for (const t of twinkles(w, h)) {
    out.push(`<circle cx="${n(t.x)}" cy="${n(t.y)}" r="${n(t.r * 4.5)}" fill="url(#desert-starglow)"/>`);
    out.push(`<path d="${glint(t.x, t.y, t.r * 3)}" fill="${A.star}" opacity="0.5"/>`);
    out.push(`<circle cx="${n(t.x)}" cy="${n(t.y)}" r="${n(t.r)}" fill="${A.star}" opacity="0.92"/>`);
  }
  return out.join("");
}

/* ---------- dunes ---------- */

type Crest = { x: number; y: number };
type Range = { pts: Pt[]; crests: { c: Crest; v: Pt; ci: number; vi: number; next: Pt; ni: number }[] };

/*
  One range of dunes as a run of points, left to right: from each valley a
  long windward rise that steepens to a sharp crest, then a short steep slip
  face down to the next valley. `cs` are the crests; valleys sit at `base`.
*/
function range(w: number, cs: Crest[], base: number, seed: number): Range {
  const pts: Pt[] = [];
  const out: Range["crests"] = [];
  const valley = (k: number, x: number): Pt => ({ x, y: base + (rnd(k + seed, 31, 13) - 0.5) * (base - cs[0].y) * 0.25 });
  let v = valley(0, cs[0].x - (cs.length > 1 ? (cs[1].x - cs[0].x) : w) * 0.75);
  pts.push({ x: v.x - w * 0.3, y: v.y + 2 });
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i];
    const after = i + 1 < cs.length ? cs[i + 1].x : c.x + (c.x - v.x) * 1.3 + w * 0.3;
    const nx = c.x + (after - c.x) * 0.46;
    const nv = valley(i + 1, nx);
    /* Windward: gentle at the foot, steepening into the crest. */
    const vi = pts.length;
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      /* Mostly a smooth swell, with a touch of a straight rise so the crest comes to an edge, not a point. */
      const e = 0.82 * (0.5 - 0.5 * Math.cos(Math.PI * t)) + 0.18 * Math.pow(t, 1.6);
      pts.push({ x: v.x + (c.x - v.x) * t, y: v.y + (c.y - v.y) * e });
    }
    const ci = pts.length - 1;
    /* Slip face: steep from the crest, easing out into the valley. */
    for (let s = 1; s <= 8; s++) {
      const t = s / 8;
      const g = 0.7 * (0.5 - 0.5 * Math.cos(Math.PI * t)) + 0.3 * (1 - Math.pow(1 - t, 2));
      pts.push({ x: c.x + (nv.x - c.x) * t, y: c.y + (nv.y - c.y) * g });
    }
    out.push({ c, v, ci, vi, next: nv, ni: pts.length - 1 });
    v = nv;
  }
  pts.push({ x: Math.max(w * 1.3, v.x + w * 0.3), y: v.y + 2 });
  return { pts, crests: out };
}

const line = (ps: Pt[]) => ps.map((p, i) => `${i ? "L" : "M"}${n(p.x)} ${n(p.y)}`).join(" ");

function body(r: Range, bottom: number): string {
  const ps = r.pts;
  return `${line(ps)} L${n(ps[ps.length - 1].x)} ${n(bottom)} L${n(ps[0].x)} ${n(bottom)} Z`;
}

/* The knife edge running from a crest down toward the viewer: a long sinuous S, out, back and out again, as a cubic's three last points. */
function ridgeOf(c: Crest, sp: number, depth: number): Pt[] {
  return [
    { x: c.x + sp * 0.34, y: c.y + depth * 0.3 },
    { x: c.x - sp * 0.3, y: c.y + depth * 0.62 },
    { x: c.x + sp * 0.12, y: c.y + depth },
  ];
}

/*
  The shadowed lee of each crest: a broad plane from the knife edge across to
  under the valley, from the crest down its far side, then straight down and
  back along the foot to the ridge. Its shade fades to clear toward the foot,
  so it melts into the dune below instead of ending in an edge.
*/
function shadows(r: Range, depth: number): string {
  return r.crests
    .map(({ c, ci, ni, next }) => {
      const sp = next.x - c.x;
      const slip = r.pts.slice(ci, ni + 1);
      const by = c.y + depth;
      const k = ridgeOf(c, sp, depth);
      const back = `C${n(k[1].x)} ${n(k[1].y)} ${n(k[0].x)} ${n(k[0].y)} ${n(c.x)} ${n(c.y)}`;
      return `${line(slip)} L${n(next.x + sp * 0.15)} ${n(next.y + depth * 0.2)} L${n(next.x + sp * 0.15)} ${n(by + depth * 0.1)} L${n(k[2].x)} ${n(by + depth * 0.1)} L${n(k[2].x)} ${n(by)} ${back} Z`;
    })
    .join(" ");
}

/* The silver edge: the top of the windward rise into each crest, and the start of the ridge line below it. */
function rims(r: Range, depth: number): { edge: string; ridge: string } {
  const edge: string[] = [];
  const ridge: string[] = [];
  for (const { c, ci, vi, next } of r.crests) {
    const from = Math.max(vi, ci - 5);
    edge.push(line(r.pts.slice(from, ci + 1)));
    const sp = next.x - c.x;
    const k = ridgeOf(c, sp, depth);
    ridge.push(`M${n(c.x)} ${n(c.y)} C${k.map((p) => `${n(p.x)} ${n(p.y)}`).join(" ")}`);
  }
  return { edge: edge.join(" "), ridge: ridge.join(" ") };
}

/* Wind ripples: faint lines that follow a dune's surface, a little below its profile. */
function ripples(r: Range, w: number, drops: number[], o: number): string {
  return drops
    .map((d, k) => {
      const ps = r.pts.filter((_, i) => i % 2 === 0).map((p, i) => ({ x: p.x, y: p.y + d + Math.sin(i * 0.9 + k * 1.7) * d * 0.06 }));
      const sub = ps.filter((p) => p.x > -10 && p.x < w + 10);
      return sub.length > 1 ? `<path d="${line(sub)}" stroke="${A.ripple}" stroke-width="0.6" fill="none" opacity="${(o * (1 - k * 0.12)).toFixed(2)}"/>` : "";
    })
    .join("");
}

function yAt(ps: Pt[], x: number): number {
  for (let i = 0; i < ps.length - 1; i++) {
    if (x >= ps[i].x && x <= ps[i + 1].x) {
      const f = (x - ps[i].x) / Math.max(0.001, ps[i + 1].x - ps[i].x);
      return ps[i].y + (ps[i + 1].y - ps[i].y) * f;
    }
  }
  return ps[ps.length - 1].y;
}

/* The ranges, far to near. */
function ranges(w: number, h: number) {
  const { top, bh } = layout(w, h);
  /* Far: a low, uneven line of small dunes. Then the tent's long range, one great sweeping dune, and a low swell in front. */
  const far = range(w, [{ x: w * 0.04, y: top + bh * 0.05 }, { x: w * 0.19, y: top + bh * 0.08 }, { x: w * 0.52, y: top + bh * 0.01 }, { x: w * 0.66, y: top + bh * 0.07 }, { x: w * 0.98, y: top + bh * 0.03 }], top + bh * 0.12, 3);
  const mid = range(w, [{ x: w * 0.27, y: top + bh * 0.13 }, { x: w * 0.95, y: top + bh * 0.1 }], top + bh * 0.27, 7);
  const near = range(w, [{ x: w * 0.42, y: top + bh * 0.24 }, { x: w * 1.4, y: top + bh * 0.4 }], top + bh * 0.62, 11);
  const front = range(w, [{ x: w * 0.86, y: top + bh * 0.66 }], top + bh * 0.86, 5);
  return { far, mid, near, front };
}

/* Where the tent stands: on the far side of the second range, a little below its crest. */
export function tentAt(w: number, h: number): { x: number; y: number; s: number } {
  const { tent } = layout(w, h);
  const { mid } = ranges(w, h);
  return { x: tent.x, y: yAt(mid.pts, tent.x) + 1.5, s: tent.s };
}

/* A low black Bedouin tent, three poles under one long sagging roof, its door open on the lamp. */
function tent(x: number, y: number, s: number): string {
  const L = x - s / 2;
  const R = x + s / 2;
  const t = s * 0.3;
  const X = (f: number) => n(L + s * f);
  const roof =
    `M${n(L)} ${n(y)} L${X(0.05)} ${n(y - t * 0.55)} Q${X(0.15)} ${n(y - t * 0.8)} ${X(0.26)} ${n(y - t * 1.0)} ` +
    `Q${X(0.38)} ${n(y - t * 0.78)} ${X(0.5)} ${n(y - t * 1.06)} Q${X(0.62)} ${n(y - t * 0.78)} ${X(0.74)} ${n(y - t * 1.0)} ` +
    `Q${X(0.85)} ${n(y - t * 0.8)} ${X(0.95)} ${n(y - t * 0.55)} L${n(R)} ${n(y)} Z`;
  const door = `M${X(0.44)} ${n(y)} L${X(0.45)} ${n(y - t * 0.62)} L${X(0.6)} ${n(y - t * 0.62)} L${X(0.61)} ${n(y)} Z`;
  const ropes =
    `M${X(0.26)} ${n(y - t)} L${n(L - s * 0.14)} ${n(y + 1)} M${X(0.05)} ${n(y - t * 0.55)} L${n(L - s * 0.08)} ${n(y + 1.5)} ` +
    `M${X(0.74)} ${n(y - t)} L${n(R + s * 0.14)} ${n(y + 1)} M${X(0.95)} ${n(y - t * 0.55)} L${n(R + s * 0.08)} ${n(y + 1.5)}`;
  return (
    `<path d="${ropes}" stroke="${A.rope}" stroke-width="0.5" fill="none" opacity="0.8"/>` +
    `<path d="${roof}" fill="${A.tent}"/>` +
    `<path d="M${X(0.05)} ${n(y - t * 0.52)} Q${X(0.26)} ${n(y - t * 0.66)} ${X(0.5)} ${n(y - t * 0.6)} Q${X(0.74)} ${n(y - t * 0.66)} ${X(0.95)} ${n(y - t * 0.52)}" stroke="${A.stripe}" stroke-width="0.7" fill="none" opacity="0.8"/>` +
    `<path d="${door}" fill="url(#desert-door)"/>`
  );
}

/* The lamp's own light at the door: a warm halo and its spill on the sand. Laid in the still picture faintly and breathed over it by the scene. */
export function glow(w: number, h: number): string {
  const tn = tentAt(w, h);
  const dx = tn.x + tn.s * 0.025;
  const dy = tn.y - tn.s * 0.08;
  return (
    `<defs>` +
    `<radialGradient id="desert-lampglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.lampCore}" stop-opacity="0.55"/><stop offset="0.25" stop-color="${A.lamp}" stop-opacity="0.22"/><stop offset="1" stop-color="${A.lamp}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="desert-spill" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.lamp}" stop-opacity="0.32"/><stop offset="1" stop-color="${A.lamp}" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<ellipse cx="${n(dx)}" cy="${n(tn.y + tn.s * 0.06)}" rx="${n(tn.s * 0.75)}" ry="${n(tn.s * 0.12)}" fill="url(#desert-spill)"/>` +
    `<circle cx="${n(dx)}" cy="${n(dy)}" r="${n(tn.s * 0.85)}" fill="url(#desert-lampglow)"/>` +
    `<circle cx="${n(dx)}" cy="${n(dy)}" r="${n(Math.max(0.9, tn.s * 0.022))}" fill="${A.lampCore}"/>`
  );
}

/* The shade of the slip faces: full at the crests, fading out at its foot so no edge shows. */
function shade0(id: string, c: string, y0: number, y1: number): string {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y0)}" x2="0" y2="${n(y1)}"><stop offset="0" stop-color="${c}"/><stop offset="0.35" stop-color="${c}" stop-opacity="0.8"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`;
}

function layer(id: string, top: string, low: string, y0: number, y1: number): string {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y0)}" x2="0" y2="${n(y1)}"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient>`;
}

const DEFS =
  `<radialGradient id="desert-halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.halo}" stop-opacity="0.26"/><stop offset="0.3" stop-color="${A.halo}" stop-opacity="0.09"/><stop offset="0.7" stop-color="${A.halo}" stop-opacity="0.025"/><stop offset="1" stop-color="${A.halo}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="desert-mooncore" cx="42%" cy="40%" r="62%"><stop offset="0" stop-color="${A.moon}"/><stop offset="1" stop-color="${A.moonEdge}"/></radialGradient>` +
  `<radialGradient id="desert-starglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.star}" stop-opacity="0.32"/><stop offset="1" stop-color="${A.star}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="desert-milk" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.milk}" stop-opacity="0.13"/><stop offset="0.5" stop-color="${A.milk}" stop-opacity="0.055"/><stop offset="1" stop-color="${A.milk}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="desert-rift" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.rift}" stop-opacity="0.5"/><stop offset="1" stop-color="${A.rift}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="desert-haze" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.haze}" stop-opacity="0.5"/><stop offset="0.55" stop-color="${A.haze}" stop-opacity="0.18"/><stop offset="1" stop-color="${A.haze}" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="desert-ridge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.crest}" stop-opacity="0.7"/><stop offset="0.5" stop-color="${A.crest}" stop-opacity="0.18"/><stop offset="1" stop-color="${A.crest}" stop-opacity="0"/></linearGradient>` +
  `<linearGradient id="desert-door" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.lamp}"/><stop offset="1" stop-color="${A.lampCore}"/></linearGradient>`;

export function scenery(w: number, h: number, phase: number = CRESCENT): string {
  const { top, bh, foot, moon: m } = layout(w, h);
  const R = ranges(w, h);
  const tn = tentAt(w, h);

  /* Each range: body lit toward its crests and darker at its foot, its slip faces in shade, silver at the crests. */
  const dune = (key: string, r: Range, lit: string, low: string, shade: string, y0: number, y1: number, depth: number, rim: number) => {
    const rm = rims(r, depth);
    return {
      defs: layer(`desert-${key}`, lit, low, y0, y1) + shade0(`desert-${key}-sh`, shade, Math.min(...r.crests.map((q) => q.c.y)), Math.max(...r.crests.map((q) => q.c.y)) + depth),
      draw:
        `<path d="${body(r, h)}" fill="url(#desert-${key})"/>` +
        `<path d="${shadows(r, depth)}" fill="url(#desert-${key}-sh)" opacity="0.92"/>` +
        `<path d="${rm.ridge}" stroke="url(#desert-ridge)" stroke-width="${n(rim * 0.6)}" fill="none" opacity="0.45"/>` +
        `<path d="${rm.edge}" stroke="${A.crest}" stroke-width="${n(rim)}" fill="none" stroke-linecap="round" opacity="${(0.35 + rim * 0.2).toFixed(2)}"/>`,
    };
  };

  const far = dune("far", R.far, A.farLit, A.far, A.farShade, top - 2, top + bh * 0.2, bh * 0.12, 0.6);
  const mid = dune("mid", R.mid, A.midLit, A.mid, A.midShade, top + bh * 0.08, top + bh * 0.42, bh * 0.22, 0.8);
  const near = dune("near", R.near, A.nearLit, A.near, A.nearShade, top + bh * 0.2, top + bh * 0.85, bh * 0.6, 1.1);
  const front = dune("front", R.front, A.frontLit, A.front, A.frontShade, top + bh * 0.6, foot + 20, bh * 0.35, 1.1);

  return (
    `<defs>${DEFS}${far.defs}${mid.defs}${near.defs}${front.defs}</defs>` +
    /* Sky: the Milky Way, the moon's halo, stars, the moon. */
    milkyWay(w, h) +
    `<circle cx="${n(m.x)}" cy="${n(m.y)}" r="${n(w * 0.46)}" fill="url(#desert-halo)"/>` +
    stars(w, h) +
    `<circle cx="${n(m.x)}" cy="${n(m.y)}" r="${n(m.r)}" fill="${A.moonEdge}" opacity="0.07"/>` +
    `<path d="${moonPath(m.x, m.y, m.r, phase)}" fill="url(#desert-mooncore)"/>` +
    /* A low violet haze along the horizon. */
    `<ellipse cx="${n(w * 0.5)}" cy="${n(top + bh * 0.04)}" rx="${n(w * 0.9)}" ry="${n(bh * 0.2)}" fill="url(#desert-haze)"/>` +
    /* The dunes, far to near, the tent on the second range. */
    far.draw +
    mid.draw +
    tent(tn.x, tn.y, tn.s) +
    `<g opacity="0.5">${glow(w, h).replace(/desert-lampglow/g, "desert-lampglow0").replace(/desert-spill/g, "desert-spill0")}</g>` +
    `<ellipse cx="${n(w * 0.5)}" cy="${n(top + bh * 0.3)}" rx="${n(w * 0.8)}" ry="${n(bh * 0.07)}" fill="url(#desert-haze)" opacity="0.35"/>` +
    near.draw +
    ripples(R.near, w, [bh * 0.07, bh * 0.14, bh * 0.22], 0.12) +
    front.draw +
    ripples(R.front, w, [bh * 0.06, bh * 0.12], 0.12)
  );
}

/* ---------- the celebration's pieces ---------- */

/* The stars that come out brighter after the shower: glints with a soft light round each, all above the words. */
export function brightStars(w: number, h: number): string {
  const out: string[] = [`<defs><radialGradient id="desert-outglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.star}" stop-opacity="0.4"/><stop offset="1" stop-color="${A.star}" stop-opacity="0"/></radialGradient></defs>`];
  const { moon: m } = layout(w, h);
  for (let k = 0; k < 24; k++) {
    const x = (0.04 + rnd(k + 3, 7919, 97) * 0.92) * w;
    const side = x < w * 0.18 || x > w * 0.82;
    const y = (0.015 + rnd(k + 3, 104729, 89) * (side ? 0.32 : 0.24)) * h;
    if (Math.hypot(x - m.x, y - m.y) < m.r * 2.4) continue;
    const r = 0.9 + rnd(k + 3, 1299709, 83) * 1;
    out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 4.5)}" fill="url(#desert-outglow)"/>`);
    out.push(`<path d="${glint(x, y, r * 3.2)}" fill="${A.star}" opacity="0.8"/>`);
    out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${A.star}"/>`);
  }
  return out.join("");
}
