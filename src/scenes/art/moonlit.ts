import { SCENE_ART } from "../../theme/tokens";

/*
  Moonlit garden: the still scenery, as SVG markup for a w by h window.
  Pure: no React, no colours of its own (SCENE_ART.moonlit in theme/tokens).

  A crescent moon and its halo in the top left corner (the look glyph sits
  top right), stars thick at the top and thin through the middle where the
  words are, and along the foot a night garden in three layers with mist
  between them: far hills, a rise of cypresses, and a near hedge flanked by
  two tall cypresses with a cord of lanterns strung between them.

  The scene file lays its few moving touches (a twinkle, a lantern's pulse,
  the rising lanterns of the celebration) over the exact spots given by
  moon(), twinkles(), lanterns(), risers() and brightStars().
*/
const A = SCENE_ART.moonlit;

const n = (v: number) => v.toFixed(1);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/* A fixed scatter: the same value for the same k every time. */
const rnd = (k: number, m: number, p: number) => ((k * m) % p) / p;

/* The strip the garden stands in: from a little under the middle down to the top of the tab bar. */
function band(w: number, h: number) {
  const foot = h - 84;
  const top = h * 0.57;
  return { top, foot, bh: foot - top };
}

export function moon(w: number, h: number) {
  return { x: w * 0.17, y: Math.max(58, h * 0.084), r: clamp(w * 0.062, 19, 27) };
}

/* The few stars that twinkle: bright ones in the top corners, clear of the moon. */
export function twinkles(w: number, h: number): { x: number; y: number; r: number }[] {
  return [
    { x: w * 0.47, y: h * 0.052, r: 1.5 },
    { x: w * 0.7, y: h * 0.108, r: 1.7 },
    { x: w * 0.9, y: h * 0.148, r: 1.4 },
  ];
}

/* Where the cord hangs, and the lanterns on it: x, y is the top of each lantern, s its half width. */
function cord(w: number, h: number) {
  const b = band(w, h);
  const y0 = b.top + b.bh * 0.17;
  const dip = b.top + b.bh * 0.5;
  return { x0: w * 0.065, x1: w * 0.935, y0, dip };
}

export function lanterns(w: number, h: number): { x: number; y: number; s: number; cy: number }[] {
  const b = band(w, h);
  const c = cord(w, h);
  const s = clamp(w * 0.021, 6.5, 9);
  return [0.17, 0.39, 0.63, 0.84].map((t, k) => {
    const x = c.x0 + (c.x1 - c.x0) * t;
    /* The point on the cord's curve (a quadratic through the dip), then a short drop of its own. */
    const on = (1 - t) * (1 - t) * c.y0 + 2 * t * (1 - t) * c.dip + t * t * c.y0;
    const y = on + b.bh * (0.035 + rnd(k + 1, 37, 11) * 0.05);
    return { x, y, s, cy: y + s * 1.6 };
  });
}

/* ---------- pieces ---------- */

function crescent(x: number, y: number, r: number): string {
  /* The lit limb is the disc less a second disc set up and to the right. */
  const r1 = r * 0.86;
  const dx = r * 0.44;
  const dy = -r * 0.2;
  const d = Math.hypot(dx, dy);
  const a = (r * r - r1 * r1 + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, r * r - a * a));
  const px = x + (a * dx) / d;
  const py = y + (a * dy) / d;
  const ax = px - (hh * dy) / d;
  const ay = py + (hh * dx) / d;
  const bx = px + (hh * dy) / d;
  const by = py - (hh * dx) / d;
  return `M${n(ax)} ${n(ay)} A${n(r)} ${n(r)} 0 1 1 ${n(bx)} ${n(by)} A${n(r1)} ${n(r1)} 0 0 0 ${n(ax)} ${n(ay)} Z`;
}

/* A four point glint, for the bright stars. */
function glint(x: number, y: number, r: number): string {
  const k = r * 0.22;
  return `M${n(x)} ${n(y - r)} Q${n(x + k)} ${n(y - k)} ${n(x + r)} ${n(y)} Q${n(x + k)} ${n(y + k)} ${n(x)} ${n(y + r)} Q${n(x - k)} ${n(y + k)} ${n(x - r)} ${n(y)} Q${n(x - k)} ${n(y - k)} ${n(x)} ${n(y - r)} Z`;
}

function stars(w: number, h: number): string {
  const m = moon(w, h);
  const out: string[] = [];
  for (let k = 0; k < 58; k++) {
    const zone = k % 6;
    const rx = rnd(k + 1, 7919, 97);
    const ry = rnd(k + 1, 104729, 89);
    const rs = rnd(k + 1, 1299709, 83);
    const x = (0.03 + rx * 0.94) * w;
    /* Four in six up top, one very faint in the middle band, one low over the garden. */
    const y = zone < 4 ? (0.015 + ry * 0.15) * h : zone === 4 ? (0.19 + ry * 0.3) * h : (0.5 + ry * 0.12) * h;
    if (Math.hypot(x - m.x, y - m.y) < m.r * 1.9) continue;
    const r = zone === 4 ? 0.55 + rs * 0.3 : 0.6 + rs * 0.75;
    const o = zone === 4 ? 0.2 + rs * 0.16 : zone === 5 ? 0.3 + rs * 0.3 : 0.4 + rs * 0.5;
    out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${r.toFixed(2)}" fill="${A.star}" opacity="${o.toFixed(2)}"/>`);
  }
  for (const t of twinkles(w, h)) {
    out.push(`<circle cx="${n(t.x)}" cy="${n(t.y)}" r="${n(t.r * 4)}" fill="url(#moonlit-starglow)"/>`);
    out.push(`<path d="${glint(t.x, t.y, t.r * 3.2)}" fill="${A.star}" opacity="0.62"/>`);
    out.push(`<circle cx="${n(t.x)}" cy="${n(t.y)}" r="${n(t.r)}" fill="${A.star}" opacity="0.9"/>`);
  }
  return out.join("");
}

/* A rolling crest as a run of points, left to right. */
function crest(w: number, y: number, amp: number, f1: number, p1: number, f2: number, p2: number): { x: number; y: number }[] {
  const steps = 44;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const u = i / steps;
    return { x: u * w, y: y - amp * (0.62 * Math.sin(u * f1 + p1) + 0.38 * Math.sin(u * f2 + p2)) };
  });
}

function at(pts: { x: number; y: number }[], x: number): number {
  const last = pts.length - 1;
  const f = clamp((x / pts[last].x) * last, 0, last);
  const i = Math.min(last - 1, Math.floor(f));
  return pts[i].y + (pts[i + 1].y - pts[i].y) * (f - i);
}

function ground(pts: { x: number; y: number }[], w: number, h: number): string {
  return `M0 ${n(h)} L${pts.map((p) => `${n(p.x)} ${n(p.y)}`).join(" L")} L${n(w)} ${n(h)} Z`;
}

/* A cypress: a slender flame standing on y, ht tall, wd across at its widest. */
function cypress(x: number, base: number, ht: number, wd: number, lean = 0): string {
  const tx = x + lean;
  const ty = base - ht;
  const half = wd / 2;
  /* The foot runs on down into the ground it stands on. */
  const y = base + ht * 0.12;
  return (
    `M${n(x - half * 0.45)} ${n(y + 2)} ` +
    `C${n(x - half * 1.25)} ${n(y - ht * 0.3)} ${n(tx - half * 0.5)} ${n(y - ht * 0.82)} ${n(tx)} ${n(ty)} ` +
    `C${n(tx + half * 0.5)} ${n(y - ht * 0.82)} ${n(x + half * 1.25)} ${n(y - ht * 0.3)} ${n(x + half * 0.45)} ${n(y + 2)} Z`
  );
}

/* A round headed tree: a few soft lobes over a short trunk. */
function roundTree(x: number, y: number, r: number): string {
  return (
    `<ellipse cx="${n(x)}" cy="${n(y - r * 1.25)}" rx="${n(r)}" ry="${n(r * 0.92)}"/>` +
    `<ellipse cx="${n(x - r * 0.62)}" cy="${n(y - r * 0.9)}" rx="${n(r * 0.66)}" ry="${n(r * 0.6)}"/>` +
    `<ellipse cx="${n(x + r * 0.66)}" cy="${n(y - r * 0.95)}" rx="${n(r * 0.62)}" ry="${n(r * 0.58)}"/>` +
    `<rect x="${n(x - r * 0.08)}" y="${n(y - r * 0.6)}" width="${n(r * 0.16)}" height="${n(r * 0.7)}"/>`
  );
}

/* A clipped hedge: low rounded domes along a line. */
function hedge(w: number, y: number, rise: number, count: number, seed: number): string {
  const step = w / count;
  let d = `M${n(-step)} ${n(y + rise * 2)} L${n(-step * 0.5)} ${n(y)}`;
  for (let i = 0; i <= count; i++) {
    const x0 = -step * 0.5 + i * step;
    const up = rise * (0.55 + rnd(i + seed, 53, 17) * 0.75);
    d += ` Q${n(x0 + step * 0.5)} ${n(y - up * 2)} ${n(x0 + step)} ${n(y)}`;
  }
  return `${d} L${n(w + step)} ${n(y + rise * 2)} Z`;
}

function mist(w: number, y: number, ry: number, o: number): string {
  return `<ellipse cx="${n(w * 0.5)}" cy="${n(y)}" rx="${n(w * 0.95)}" ry="${n(ry)}" fill="url(#moonlit-mist)" opacity="${o}"/>`;
}

function lantern(x: number, y: number, s: number, from: number): string {
  const b0 = y + s * 0.5;
  const b1 = y + s * 2.7;
  const body =
    `M${n(x - s * 0.7)} ${n(b0)} C${n(x - s * 1.22)} ${n(y + s * 1.1)} ${n(x - s * 1.08)} ${n(y + s * 2.2)} ${n(x - s * 0.52)} ${n(b1)} ` +
    `L${n(x + s * 0.52)} ${n(b1)} C${n(x + s * 1.08)} ${n(y + s * 2.2)} ${n(x + s * 1.22)} ${n(y + s * 1.1)} ${n(x + s * 0.7)} ${n(b0)} Z`;
  return (
    `<path d="M${n(x)} ${n(from)} L${n(x)} ${n(y)}" stroke="${A.cord}" stroke-width="0.8" opacity="0.8" fill="none"/>` +
    `<circle cx="${n(x)}" cy="${n(y + s * 1.6)}" r="${n(s * 6.2)}" fill="url(#moonlit-lampglow)"/>` +
    `<path d="${body}" fill="url(#moonlit-lamp)"/>` +
    `<path d="M${n(x)} ${n(b0)} L${n(x)} ${n(b1)} M${n(x - s * 0.42)} ${n(b0)} Q${n(x - s * 0.8)} ${n(y + s * 1.6)} ${n(x - s * 0.3)} ${n(b1)} M${n(x + s * 0.42)} ${n(b0)} Q${n(x + s * 0.8)} ${n(y + s * 1.6)} ${n(x + s * 0.3)} ${n(b1)}" stroke="${A.frame}" stroke-width="0.7" opacity="0.5" fill="none"/>` +
    `<path d="M${n(x - s * 0.3)} ${n(y)} L${n(x + s * 0.3)} ${n(y)} L${n(x + s * 0.78)} ${n(b0)} L${n(x - s * 0.78)} ${n(b0)} Z" fill="${A.frame}"/>` +
    `<rect x="${n(x - s * 0.58)}" y="${n(b1)}" width="${n(s * 1.16)}" height="${n(s * 0.3)}" rx="${n(s * 0.1)}" fill="${A.frame}"/>` +
    `<path d="M${n(x)} ${n(b1 + s * 0.3)} L${n(x)} ${n(b1 + s * 1.05)}" stroke="${A.lantern}" stroke-width="0.9" opacity="0.7" stroke-linecap="round" fill="none"/>`
  );
}

const DEFS =
  `<radialGradient id="moonlit-halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.halo}" stop-opacity="0.3"/><stop offset="0.3" stop-color="${A.halo}" stop-opacity="0.12"/><stop offset="0.65" stop-color="${A.halo}" stop-opacity="0.035"/><stop offset="1" stop-color="${A.halo}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="moonlit-near" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.moon}" stop-opacity="0.34"/><stop offset="0.55" stop-color="${A.moon}" stop-opacity="0.1"/><stop offset="1" stop-color="${A.moon}" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="moonlit-moon" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${A.moon}"/><stop offset="1" stop-color="${A.halo}"/></linearGradient>` +
  `<radialGradient id="moonlit-starglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.star}" stop-opacity="0.3"/><stop offset="1" stop-color="${A.star}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="moonlit-mist" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.mist}" stop-opacity="1"/><stop offset="0.6" stop-color="${A.mist}" stop-opacity="0.45"/><stop offset="1" stop-color="${A.mist}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="moonlit-lampglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.glow}" stop-opacity="0.42"/><stop offset="0.3" stop-color="${A.lantern}" stop-opacity="0.16"/><stop offset="1" stop-color="${A.lantern}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="moonlit-lamp" cx="50%" cy="56%" r="60%"><stop offset="0" stop-color="${A.moon}"/><stop offset="0.45" stop-color="${A.glow}"/><stop offset="1" stop-color="${A.lantern}"/></radialGradient>`;

function layer(id: string, top: string, low: string, y0: number, y1: number): string {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y0)}" x2="0" y2="${n(y1)}"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient>`;
}

export function scenery(w: number, h: number): string {
  const b = band(w, h);
  const m = moon(w, h);
  const c = cord(w, h);
  const u = b.bh;

  const far = crest(w, b.top + u * 0.36, u * 0.05, 5.1, 0.6, 11.3, 2.1);
  const mid = crest(w, b.top + u * 0.56, u * 0.06, 4.3, 2.6, 9.7, 0.4);
  const nearY = b.top + u * 0.8;

  /* Far: a faint row of small cypresses along the ridge. */
  const farTrees = [0.08, 0.13, 0.31, 0.36, 0.41, 0.58, 0.77, 0.82, 0.9]
    .map((fx, k) => cypress(fx * w, at(far, fx * w), u * (0.1 + rnd(k + 1, 41, 13) * 0.07), u * 0.035))
    .join(" ");

  /* Middle: two stands of cypress of uneven height, and round trees between. */
  const midTrees = [
    [0.2, 0.3, 0.085], [0.255, 0.4, 0.1], [0.31, 0.27, 0.08],
    [0.69, 0.25, 0.08], [0.745, 0.38, 0.1], [0.8, 0.31, 0.085], [0.975, 0.24, 0.08],
  ]
    .map(([fx, ht, wd]) => cypress(fx * w, at(mid, fx * w), u * ht, u * wd))
    .join(" ");
  const midRound = [[0.045, 0.075], [0.895, 0.08]].map(([fx, r]) => roundTree(fx * w, at(mid, fx * w) + 2, u * r)).join("");

  /* Near: the two tall cypresses the cord hangs from, each with a shorter one beside it. */
  const posts =
    cypress(c.x0, nearY + 4, nearY - c.y0 + u * 0.1, u * 0.2, w * 0.004) +
    " " +
    cypress(c.x1, nearY + 4, nearY - c.y0 + u * 0.12, u * 0.2, -w * 0.004) +
    " " +
    cypress(w * 0.155, nearY + 4, u * 0.36, u * 0.13) +
    " " +
    cypress(w * 0.86, nearY + 4, u * 0.3, u * 0.12);

  const ls = lanterns(w, h);
  const cordPath = `M${n(c.x0)} ${n(c.y0)} Q${n(w * 0.5)} ${n(2 * c.dip - c.y0)} ${n(c.x1)} ${n(c.y0)}`;
  const onCord = (x: number) => {
    const t = (x - c.x0) / (c.x1 - c.x0);
    return (1 - t) * (1 - t) * c.y0 + 2 * t * (1 - t) * (2 * c.dip - c.y0) + t * t * c.y0;
  };

  /* A few fireflies at rest, so the still picture has them too. */
  const flies = [[0.27, 0.72], [0.52, 0.66], [0.74, 0.75], [0.44, 0.84], [0.63, 0.88], [0.12, 0.86]]
    .map(([fx, fy], k) => {
      const x = fx * w;
      const y = b.top + u * fy;
      return `<circle cx="${n(x)}" cy="${n(y)}" r="3.4" fill="${A.firefly}" opacity="0.14"/><circle cx="${n(x)}" cy="${n(y)}" r="${k % 2 ? 1.1 : 1.4}" fill="${A.firefly}" opacity="0.8"/>`;
    })
    .join("");

  return (
    `<defs>${DEFS}` +
    /* Each layer is darkest at its crest and pales into mist toward its foot, where the next one cuts in. */
    layer("moonlit-far", A.far, A.farLit, b.top + u * 0.2, b.top + u * 0.62) +
    layer("moonlit-hill", A.hill, A.hillLit, b.top + u * 0.28, b.top + u * 0.86) +
    layer("moonlit-back", A.leaf, A.near, nearY - u * 0.17, nearY + u * 0.02) +
    layer("moonlit-front", A.hill, A.near, b.top, nearY - u * 0.05) +
    `</defs>` +
    /* Sky: halo, moon, stars. */
    `<circle cx="${n(m.x)}" cy="${n(m.y)}" r="${n(w * 0.52)}" fill="url(#moonlit-halo)"/>` +
    `<circle cx="${n(m.x)}" cy="${n(m.y)}" r="${n(m.r * 2.6)}" fill="url(#moonlit-near)"/>` +
    stars(w, h) +
    `<circle cx="${n(m.x)}" cy="${n(m.y)}" r="${n(m.r * 0.98)}" fill="${A.moon}" opacity="0.035"/>` +
    `<path d="${crescent(m.x, m.y, m.r)}" fill="url(#moonlit-moon)"/>` +
    /* Garden, back to front, with mist lying between the layers. */
    mist(w, b.top + u * 0.34, u * 0.22, 0.12) +
    `<g fill="url(#moonlit-far)"><path d="${farTrees}"/><path d="${ground(far, w, h)}"/></g>` +
    `<g fill="url(#moonlit-hill)"><path d="${midTrees}"/>${midRound}<path d="${ground(mid, w, h)}"/></g>` +
    `<path d="${hedge(w, nearY - u * 0.075, u * 0.04, 7, 11)}" fill="url(#moonlit-back)"/>` +
    `<g fill="url(#moonlit-front)"><path d="${posts}"/><path d="${hedge(w, nearY, u * 0.045, 9, 3)}"/><rect x="0" y="${n(nearY + u * 0.05)}" width="${n(w)}" height="${n(h - nearY)}"/></g>` +
    `<path d="${cordPath}" stroke="${A.cord}" stroke-width="1" opacity="0.85" fill="none"/>` +
    ls.map((l) => lantern(l.x, l.y, l.s, onCord(l.x))).join("") +
    flies
  );
}

/* ---------- the celebration's pieces ---------- */

/*
  The lanterns that rise when a passage is memorized. Each climbs from under
  the foot to (x, y), growing smaller and fainter as it goes, and rests there.
  Across the middle they rest high, above the words (which start well up a
  short phone); only the side lanes hold any lower. `from` is when in the whole it sets off (0 to 0.5).
*/
export function risers(w: number, h: number): { x: number; y: number; s: number; rest: number; from: number; sway: number }[] {
  const spots: [number, number][] = [
    [0.08, 0.3], [0.92, 0.25], [0.34, 0.1], [0.77, 0.085], [0.52, 0.075], [0.63, 0.03], [0.94, 0.355], [0.43, 0.035], [0.89, 0.15], [0.11, 0.2],
  ];
  return spots.map(([fx, fy], k) => ({
    x: fx * w,
    y: fy * h,
    /* Higher is further: smaller and fainter. */
    s: clamp(w * 0.03, 9, 13) * (0.5 + fy * 1.5),
    rest: 0.64 + fy,
    from: ((k * 7) % 10) / 20,
    sway: (k % 2 ? 1 : -1) * (10 + rnd(k + 1, 29, 7) * 12),
  }));
}

/* One paper lantern for the sky, drawn in a 6s by 6s box round its middle: its glow, its shade, the flame's light at the mouth. */
export function skyLantern(s: number): string {
  const c = s * 3;
  const shade =
    `M${n(c - s * 0.82)} ${n(c - s * 0.75)} Q${n(c)} ${n(c - s * 1.55)} ${n(c + s * 0.82)} ${n(c - s * 0.75)} ` +
    `L${n(c + s * 0.56)} ${n(c + s * 1.05)} Q${n(c)} ${n(c + s * 1.22)} ${n(c - s * 0.56)} ${n(c + s * 1.05)} Z`;
  return (
    `<defs>` +
    `<radialGradient id="moonlit-skyglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.glow}" stop-opacity="0.55"/><stop offset="0.4" stop-color="${A.lantern}" stop-opacity="0.2"/><stop offset="1" stop-color="${A.lantern}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="moonlit-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.lantern}"/><stop offset="0.4" stop-color="${A.glow}"/><stop offset="1" stop-color="${A.moon}"/></linearGradient>` +
    `</defs>` +
    `<circle cx="${n(c)}" cy="${n(c)}" r="${n(s * 3)}" fill="url(#moonlit-skyglow)"/>` +
    `<path d="${shade}" fill="url(#moonlit-shade)"/>` +
    `<ellipse cx="${n(c)}" cy="${n(c + s * 1.08)}" rx="${n(s * 0.5)}" ry="${n(s * 0.13)}" fill="${A.moon}"/>`
  );
}

/* The stars that come out brighter as the lanterns climb: glints with a soft light round each. */
export function brightStars(w: number, h: number): string {
  const out: string[] = [`<defs><radialGradient id="moonlit-outglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${A.star}" stop-opacity="0.42"/><stop offset="1" stop-color="${A.star}" stop-opacity="0"/></radialGradient></defs>`];
  const m = moon(w, h);
  for (let k = 0; k < 26; k++) {
    const x = (0.04 + rnd(k + 3, 7919, 97) * 0.92) * w;
    /* High across the middle, above the words; down to a third of the way only in the side lanes. */
    const side = x < w * 0.18 || x > w * 0.82;
    const y = (0.015 + rnd(k + 3, 104729, 89) * (side ? 0.3 : 0.12)) * h;
    if (Math.hypot(x - m.x, y - m.y) < m.r * 2.2) continue;
    const r = 1 + rnd(k + 3, 1299709, 83) * 1.1;
    out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 4.5)}" fill="url(#moonlit-outglow)"/>`);
    out.push(`<path d="${glint(x, y, r * 3.4)}" fill="${A.star}" opacity="0.85"/>`);
    out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${A.star}"/>`);
  }
  return out.join("");
}
