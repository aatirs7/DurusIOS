import { SCENE_ART } from "../../theme/tokens";

/*
  Cherry blossom: the still scenery, as SVG markup for a w by h window. Pure:
  no React, no colours of its own (SCENE_ART in theme/tokens).

  Two boughs reach in from the top corners, heavy with blossom, and keep to
  the corners. At the foot, three soft ridges of hills in spring haze, with
  two blossoming trees standing on them and a third far off. The middle of
  the window is left to the sky.

  Everything is placed by a fixed seed, so it is the same picture every time.
  The boughs are laid out on a 393 point wide sheet and scaled to the window,
  each pinned to its own corner.
*/

const C = SCENE_ART.cherry;
const SHEET = 393;
/* The tab bar covers this much of the foot. */
const BAR = 84;

type P = readonly [number, number];
type Curve = readonly [P, P, P, P];

const n = (x: number) => (Math.round(x * 10) / 10).toString();

/* A small fixed-seed generator (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function at(c: Curve, t: number): P {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const d = 3 * u * t * t;
  const e = t * t * t;
  return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]];
}

function heading(c: Curve, t: number): number {
  const u = 1 - t;
  const dx = 3 * u * u * (c[1][0] - c[0][0]) + 6 * u * t * (c[2][0] - c[1][0]) + 3 * t * t * (c[3][0] - c[2][0]);
  const dy = 3 * u * u * (c[1][1] - c[0][1]) + 6 * u * t * (c[2][1] - c[1][1]) + 3 * t * t * (c[3][1] - c[2][1]);
  return Math.atan2(dy, dx);
}

/* A limb: the curve drawn as a filled shape that tapers from w0 to w1, so wood thins like wood. */
function limb(c: Curve, w0: number, w1: number, map: (p: P) => P, steps = 9): string {
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = at(c, t);
    const a = heading(c, t) + Math.PI / 2;
    const half = (w0 + (w1 - w0) * Math.pow(t, 0.75)) / 2;
    const l = map([x + Math.cos(a) * half, y + Math.sin(a) * half]);
    const r = map([x - Math.cos(a) * half, y - Math.sin(a) * half]);
    left.push(`${n(l[0])} ${n(l[1])}`);
    right.unshift(`${n(r[0])} ${n(r[1])}`);
  }
  return `M${left.join("L")}L${right.join("L")}Z`;
}

/* A circle as a path piece, so many can share one element. */
const dot = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;

/*
  Many round dabs in one element: each is a stub of a line with a round cap,
  a dozen characters where a circle drawn as arcs takes fifty. They are
  sorted by size into a few bands, one path a band, under one opacity.
  `whole` places them to the nearest point, for soft dabs that need no finer.
*/
type Speck = readonly [number, number, number];
function specks(list: Speck[], color: string, opacity: string | number, bands = 2, whole = false): string {
  if (!list.length) return "";
  let lo = Infinity;
  let hi = 0;
  for (const [, , r] of list) {
    lo = Math.min(lo, r);
    hi = Math.max(hi, r);
  }
  const d: string[] = Array.from({ length: bands }, () => "");
  const sum: number[] = Array.from({ length: bands }, () => 0);
  const count: number[] = Array.from({ length: bands }, () => 0);
  for (const [x, y, r] of list) {
    const b = hi > lo ? Math.min(bands - 1, Math.floor(((r - lo) / (hi - lo)) * bands)) : 0;
    d[b] += whole ? `M${Math.round(x)} ${Math.round(y)}h0.1` : `M${n(x)} ${n(y)}h0.1`;
    sum[b] += r;
    count[b]++;
  }
  let out = "";
  for (let b = 0; b < bands; b++) {
    if (count[b]) out += `<path d="${d[b]}" stroke="${color}" stroke-width="${n((sum[b] / count[b]) * 2)}" stroke-linecap="round" fill="none"/>`;
  }
  return `<g opacity="${opacity}">${out}</g>`;
}

/* Numbers run together the short way: a minus sign is its own separator. */
function run(v: number[]): string {
  let out = "";
  for (let i = 0; i < v.length; i++) {
    const t = n(v[i]);
    out += i && t[0] !== "-" ? ` ${t}` : t;
  }
  return out;
}

/* One cherry blossom as a single path: five petals round a centre, each with the notch at its tip. */
function blossom(x: number, y: number, r: number, rot: number, plain = false): string {
  let d = "";
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * Math.PI * 2) / 5;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    /* Petal drawn pointing up, then turned; each point is written from the one before. */
    const q = (px: number, py: number): P => [(px * cos - py * sin) * r, (px * sin + py * cos) * r];
    const base = q(0, -0.08);
    const tipL = q(-0.2, -1);
    const notch = q(0, -0.84);
    const tipR = q(0.2, -1);
    const bowL = q(-0.8, -0.52);
    const bowR = q(0.8, -0.52);
    if (plain) {
      /* Seen behind the others: the petal without its notch. */
      const tip = q(0, -0.98);
      const l = q(-0.86, -0.62);
      const rt = q(0.86, -0.62);
      d += `M${run([x + base[0], y + base[1]])}q${run([l[0] - base[0], l[1] - base[1], tip[0] - base[0], tip[1] - base[1]])}q${run([rt[0] - tip[0], rt[1] - tip[1], base[0] - tip[0], base[1] - tip[1]])}z`;
      continue;
    }
    d +=
      `M${run([x + base[0], y + base[1]])}` +
      `q${run([bowL[0] - base[0], bowL[1] - base[1], tipL[0] - base[0], tipL[1] - base[1]])}` +
      `l${run([notch[0] - tipL[0], notch[1] - tipL[1]])}` +
      `l${run([tipR[0] - notch[0], tipR[1] - notch[1]])}` +
      `q${run([bowR[0] - tipR[0], bowR[1] - tipR[1], base[0] - tipR[0], base[1] - tipR[1]])}z`;
  }
  return d;
}

/* A young leaf: a pointed sliver. */
function leaf(x: number, y: number, len: number, a: number): string {
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const q = (px: number, py: number) => `${n(x + (px * cos - py * sin) * len)} ${n(y + (px * sin + py * cos) * len)}`;
  return `M${q(0, 0)}C${q(0.3, -0.26)} ${q(0.75, -0.2)} ${q(1, 0)}C${q(0.7, 0.16)} ${q(0.3, 0.2)} ${q(0, 0)}Z`;
}

/* ---------- The boughs ---------- */

type Limb = { c: Curve; w0: number; w1: number; twigs: number; seed: number; bare?: number };

/* On the 393 wide sheet. The left bough is pinned to the left edge, the right to the right. */
const LEFT: Limb[] = [
  { c: [[-26, 46], [44, 22], [96, 74], [176, 54]], w0: 12.5, w1: 1.5, twigs: 6, seed: 11, bare: 0.16 },
  { c: [[-12, -18], [26, 22], [4, 62], [26, 104]], w0: 8.5, w1: 1.3, twigs: 5, seed: 23, bare: 0.3 },
  { c: [[44, 39], [72, 26], [96, 18], [132, -8]], w0: 5.2, w1: 1.6, twigs: 3, seed: 37 },
  { c: [[15, 52], [36, 66], [54, 82], [80, 84]], w0: 3.8, w1: 1, twigs: 3, seed: 41 },
  { c: [[104, 56], [120, 68], [136, 72], [152, 82]], w0: 3, w1: 0.9, twigs: 2, seed: 53 },
];
const RIGHT: Limb[] = [
  { c: [[420, 20], [352, 46], [326, 14], [270, 40]], w0: 11.5, w1: 1.4, twigs: 5, seed: 67, bare: 0.16 },
  { c: [[404, -18], [370, 24], [394, 66], [366, 108]], w0: 8, w1: 1.2, twigs: 5, seed: 71, bare: 0.28 },
  { c: [[356, 32], [338, 48], [326, 66], [300, 78]], w0: 4.6, w1: 1, twigs: 3, seed: 83 },
  { c: [[386, 62], [366, 70], [350, 88], [334, 90]], w0: 3.2, w1: 0.9, twigs: 2, seed: 97 },
  { c: [[330, 24], [312, 14], [298, 6], [280, -10]], w0: 3.6, w1: 1.4, twigs: 2, seed: 101 },
];

type Site = { p: P; size: number };
type Bough = { wood: string; twigs: string; sites: Site[] };

function bough(limbs: Limb[], map: (p: P) => P): Bough {
  let wood = "";
  let twigs = "";
  const sites: Site[] = [];
  for (const l of limbs) {
    const r = seeded(l.seed);
    wood += limb(l.c, l.w0, l.w1, map);
    const from = l.bare ?? 0.12;
    for (let i = 0; i < l.twigs; i++) {
      const t = from + ((i + 0.3 + r() * 0.5) / l.twigs) * (0.96 - from);
      const [x, y] = at(l.c, t);
      const side = i % 2 ? 1 : -1;
      const a = heading(l.c, t) + side * (0.7 + r() * 0.5);
      const len = 15 + r() * 20;
      const bend = a + side * -0.5;
      const end: P = [x + Math.cos(a) * len, y + Math.sin(a) * len];
      const mid: P = [x + Math.cos(bend) * len * 0.55, y + Math.sin(bend) * len * 0.55];
      const wide = Math.max(1.5, (l.w0 + (l.w1 - l.w0) * Math.pow(t, 0.75)) * 0.42);
      twigs += limb([[x, y], [(x + mid[0]) / 2, (y + mid[1]) / 2], mid, end], wide, 0.7, map, 3);
      sites.push({ p: end, size: 0.95 + r() * 0.35 });
      if (i % 2) sites.push({ p: mid, size: 0.65 + r() * 0.25 });
    }
    /* Blossom along the limb itself, thickening toward its tip. */
    for (let i = 0; i < 3; i++) {
      const t = 0.48 + i * 0.22 + r() * 0.06;
      sites.push({ p: at(l.c, Math.min(1, t)), size: 0.7 + r() * 0.4 });
    }
  }
  return { wood, twigs, sites };
}

type Bloom = { haze: string; back: Speck[]; mid: string; front: string[]; hearts: Speck[]; buds: Speck[]; leaves: string };

/*
  The blossom on a bough's sites. `more` adds the blossoms that open in the
  celebration, and only those. Kept light for the phone, which reads this
  markup on every tab: the shaded blossoms behind are five round dabs each,
  the ones in front are few and large, and each tone shares one element.
*/
function bloom(sites: Site[], map: (p: P) => P, s: number, seed: number, more: boolean): Bloom {
  const r = seeded(seed);
  const out: Bloom = { haze: "", back: [], mid: "", front: [], hearts: [], buds: [], leaves: "" };
  for (const site of sites) {
    const [x, y] = map(site.p);
    const spread = 13 * s * site.size;
    if (!more) {
      out.haze += dot(Math.round(x + (r() - 0.5) * spread), Math.round(y + (r() - 0.5) * spread), Math.round(spread * (1.25 + r() * 0.5)));
      /* Far blossoms, a deeper pink, read as the shaded side of the cluster. */
      for (let i = 0; i < 2; i++) {
        const a = r() * 6.283;
        const d = spread * (0.5 + r() * 0.75);
        const bx = x + Math.cos(a) * d + 1.5 * s;
        const by = y + Math.sin(a) * d + 2.5 * s;
        const br = (6.2 + r() * 3) * s * site.size;
        const turn = r() * 6.283;
        for (let j = 0; j < 5; j++) out.back.push([bx + Math.cos(turn + j * 1.2566) * br * 0.56, by + Math.sin(turn + j * 1.2566) * br * 0.56, br * 0.47]);
      }
      if (r() < 0.75) {
        const a = r() * 6.283;
        const d = spread * (0.45 + r() * 0.6);
        out.mid += blossom(x + Math.cos(a) * d, y + Math.sin(a) * d, (6.8 + r() * 2.8) * s * site.size, r() * 6.283, true);
      }
      if (r() < 0.55) {
        const a = r() * 6.283;
        out.buds.push([x + Math.cos(a) * spread * 1.15, y + Math.sin(a) * spread * 1.15, (1.5 + r() * 1.1) * s]);
      }
      if (r() < 0.3) out.leaves += leaf(x, y, (9 + r() * 6) * s, r() * 6.283);
    }
    const count = more ? 1 : site.size > 1.2 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const a = r() * 6.283;
      const d = spread * (more ? 0.5 + r() * 0.8 : r() * 0.6);
      const bx = x + Math.cos(a) * d;
      const by = y + Math.sin(a) * d;
      const br = (more ? 7 + r() * 3 : 7.4 + r() * 3.4) * s * site.size;
      out.front.push(blossom(bx, by, br, r() * 6.283));
      for (let j = 0; j < 3; j++) {
        const ha = r() * 6.283;
        out.hearts.push([bx + Math.cos(ha) * br * 0.2, by + Math.sin(ha) * br * 0.2, Math.max(0.45, br * 0.055)]);
      }
    }
  }
  return out;
}

function corners(w: number): { left: (p: P) => P; right: (p: P) => P; s: number } {
  const s = Math.max(0.8, Math.min(1.25, w / SHEET));
  return { s, left: ([x, y]) => [x * s, y * s], right: ([x, y]) => [w - (SHEET - x) * s, y * s] };
}

function boughs(w: number, more: boolean, only?: 0 | 1): string {
  const { s, left, right } = corners(w);
  let out = "";
  const each: [Limb[], (p: P) => P, number][] = [
    [LEFT, left, 5],
    [RIGHT, right, 9],
  ];
  for (const [limbs, map, seed] of only === undefined ? each : [each[only]]) {
    const b = bough(limbs, map);
    const f = bloom(b.sites, map, s, seed + (more ? 100 : 0), more);
    if (!more) {
      out += `<path d="${f.haze}" fill="url(#cherryHaze)" opacity="0.5"/>`;
      out += specks(f.back, C.blossomDeep, 0.5, 2, true);
      out += `<path d="${b.twigs}" fill="${C.twig}" opacity="0.9"/>`;
      out += `<path d="${b.wood}" fill="url(#cherryWood)"/>`;
      out += `<path d="${f.leaves}" fill="${C.leaf}" opacity="0.8"/>`;
      out += `<path d="${f.mid}" fill="${C.blossom}" opacity="0.9"/>`;
      out += specks(f.buds, C.heart, 0.75, 1);
    }
    out += f.front.map((d) => `<path d="${d}" fill="url(#cherryPetal)"/>`).join("");
    out += specks(f.hearts, C.heart, 0.8, 1);
  }
  return out;
}

/* ---------- The foot: hills and trees ---------- */

function ridge(w: number, base: number, amp: number, f1: number, p1: number, f2: number, p2: number): (x: number) => number {
  return (x) => base - amp * (0.6 * Math.sin((x / w) * 6.283 * f1 + p1) + 0.4 * Math.sin((x / w) * 6.283 * f2 + p2));
}

function hill(w: number, h: number, y: (x: number) => number): string {
  const steps = 28;
  let d = `M0 ${n(h)}`;
  for (let i = 0; i <= steps; i++) {
    const x = (w * i) / steps;
    d += `L${n(x)} ${n(y(x))}`;
  }
  return `${d}L${n(w)} ${n(h)}Z`;
}

/* A blossoming tree seen from far off: a forked trunk under a cloud of blossom, lit from the upper left. */
function tree(x: number, y: number, H: number, seed: number, haze: number, thick: number): string {
  const r = seeded(seed);
  const lean = (r() - 0.5) * 0.12 * H;
  const same = (p: P) => p;
  const fork: P = [x + lean, y - H * 0.4];
  let wood = limb([[x, y + H * 0.02], [x - lean * 0.4, y - H * 0.14], [x + lean * 1.3, y - H * 0.26], fork], H * 0.075, H * 0.04, same, 5);
  const arms: P[] = [
    [x + lean - H * 0.26, y - H * 0.64],
    [x + lean + H * 0.04, y - H * 0.8],
    [x + lean + H * 0.28, y - H * 0.62],
  ];
  for (const [ax, ay] of arms) {
    wood += limb([fork, [fork[0] + (ax - fork[0]) * 0.25, fork[1] - H * 0.1], [ax - (ax - fork[0]) * 0.2, ay + H * 0.12], [ax, ay]], H * 0.04, H * 0.012, same, 4);
  }
  /* A wide, low crown, as a cherry grows: lobes of blossom, each a scatter of small dabs. */
  const lobes: [number, number, number][] = [
    [0, -0.7, 0.27],
    [-0.34, -0.6, 0.22],
    [0.35, -0.6, 0.23],
    [-0.15, -0.88, 0.17],
    [0.2, -0.85, 0.16],
    [-0.58, -0.46, 0.14],
    [0.6, -0.45, 0.15],
    [0.02, -0.5, 0.2],
  ];
  const shade: Speck[] = [];
  const body: Speck[] = [];
  const light: Speck[] = [];
  for (const [lx, ly, lr] of lobes) {
    const count = Math.round((9 + lr * 62) * thick);
    for (let i = 0; i < count; i++) {
      const a = r() * 6.283;
      const d = Math.pow(r(), 0.62) * lr * H;
      const ox = Math.cos(a) * d;
      const oy = Math.sin(a) * d * 0.8;
      const cx = x + lean + lx * H + ox;
      const cy = y + ly * H + oy;
      const cr = (0.031 + r() * 0.038) * H;
      /* Where the dab sits in its lobe: the upper left catches the light, the lower right holds the shade. */
      const lit = (-ox * 0.6 - oy * 0.8) / (lr * H);
      if (lit < 0.35) shade.push([cx + H * 0.012, cy + H * 0.03, cr * 1.08]);
      body.push([cx, cy, cr]);
      if (lit > 0.05) {
        light.push([cx - H * 0.006 + (r() - 0.5) * cr, cy - H * 0.012 + (r() - 0.5) * cr, cr * (0.26 + r() * 0.2)]);
        if (r() < 0.5) light.push([cx + (r() - 0.5) * cr * 1.6, cy - r() * cr, cr * 0.2]);
      }
    }
  }
  /* Loose sprays at the edge of the crown, so its outline is not a cloud's. */
  const sprays: Speck[] = [];
  for (let i = 0; i < Math.round(36 * thick); i++) {
    const a = r() * 6.283;
    const d = 0.84 + r() * 0.2;
    sprays.push([x + lean + Math.cos(a) * d * H * 0.72, y - H * 0.64 + Math.sin(a) * d * H * 0.34, (0.008 + r() * 0.014) * H]);
  }
  /* Petals let fall on the grass under it. */
  const fallen: Speck[] = [];
  for (let i = 0; i < Math.round(14 * thick); i++) fallen.push([x + (r() - 0.5) * H * 1.1, y + H * 0.03 + r() * H * 0.1, (0.008 + r() * 0.01) * H]);
  const o = (v: number) => n(v * haze);
  /* The small far tree needs its dabs placed finely; the nearer ones do not. */
  const whole = H > 50;
  return (
    `<ellipse cx="${n(x + H * 0.06)}" cy="${n(y + H * 0.03)}" rx="${n(H * 0.5)}" ry="${n(H * 0.055)}" fill="${C.shade}" opacity="${o(0.35)}"/>` +
    specks(fallen, C.petal, o(0.85), 1) +
    specks(shade, C.blossomDeep, o(0.55), 2, whole) +
    `<path d="${wood}" fill="${C.twig}" opacity="${o(0.8)}"/>` +
    `<g opacity="${o(0.9)}">${specks(body, C.blossom, 1, 3, whole)}${specks(sprays, C.blossom, 1, 1)}</g>` +
    specks(light, C.glint, o(0.62), 2, whole)
  );
}

function foot(w: number, h: number): string {
  const floor = h - BAR;
  const far = ridge(w, floor - h * 0.165, h * 0.018, 1.1, 0.6, 2.3, 2.1);
  const mid = ridge(w, floor - h * 0.11, h * 0.022, 0.9, 3.4, 1.9, 0.4);
  const near = ridge(w, floor - h * 0.05, h * 0.018, 0.8, 1.2, 2.1, 4.2);
  /* The trees keep their share of a short window as well as a narrow one. */
  const s = Math.max(0.6, Math.min(1.2, w / SHEET, h / 852));
  const farTop = floor - h * 0.19;
  return (
    `<ellipse cx="${n(w * 0.66)}" cy="${n(floor - h * 0.18)}" rx="${n(w * 0.75)}" ry="${n(h * 0.17)}" fill="url(#cherrySun)"/>` +
    `<path d="${hill(w, h, far)}" fill="url(#cherryFar)"/>` +
    tree(w * 0.56, far(w * 0.56) + 2, 34 * s, 301, 0.6, 0.5) +
    `<path d="${hill(w, h, mid)}" fill="url(#cherryHill)"/>` +
    `<rect x="0" y="${n(farTop)}" width="${n(w)}" height="${n(h - farTop)}" fill="url(#cherryMist)"/>` +
    tree(w * 0.2, mid(w * 0.2) + 5 * s, 74 * s, 211, 0.94, 0.9) +
    `<path d="${hill(w, h, near)}" fill="url(#cherryNear)"/>` +
    tree(w * 0.8, near(w * 0.8) + 6 * s, 100 * s, 157, 1, 1)
  );
}

function defs(): string {
  const lin = (id: string, stops: [number, string, number][]) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
  const rad = (id: string, stops: [number, string, number][]) =>
    `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</radialGradient>`;
  return (
    "<defs>" +
    rad("cherrySun", [[0, C.sun, 0.85], [0.5, C.sun, 0.35], [1, C.sun, 0]]) +
    rad("cherryHaze", [[0, C.blossom, 0.7], [0.6, C.blossom, 0.25], [1, C.blossom, 0]]) +
    rad("cherryPetal", [[0, C.blossomDeep, 1], [0.3, C.blossom, 1], [1, C.glint, 1]]) +
    lin("cherryWood", [[0, C.twig, 1], [1, C.bough, 1]]) +
    lin("cherryFar", [[0, C.far, 0.85], [0.4, C.far, 0.55], [1, C.mist, 0.4]]) +
    lin("cherryHill", [[0, C.hill, 1], [0.5, C.mist, 0.9], [1, C.mist, 0.9]]) +
    lin("cherryNear", [[0, C.near, 1], [0.6, C.hill, 1], [1, C.hill, 1]]) +
    lin("cherryMist", [[0, C.mist, 0], [0.4, C.mist, 0.42], [1, C.mist, 0.1]]) +
    "</defs>"
  );
}

/* The whole still picture. */
export function scenery(w: number, h: number): string {
  return defs() + foot(w, h) + boughs(w, false);
}

/* The blossoms that open on the boughs in the celebration, to lay over scenery(). */
export function opened(w: number, _h: number): string {
  return defs() + boughs(w, true);
}

/* One fallen petal for the drift and the shower, pointing up in a box `size` wide and tall: a notched cherry petal. */
export function petalPath(size: number): string {
  const q = (x: number, y: number) => `${n(size / 2 + x * size * 0.5)} ${n(size * 0.96 + y * size * 0.92)}`;
  return `M${q(0, 0)}C${q(-0.62, -0.2)} ${q(-0.74, -0.82)} ${q(-0.22, -1)}L${q(0, -0.86)}L${q(0.22, -1)}C${q(0.74, -0.82)} ${q(0.62, -0.2)} ${q(0, 0)}Z`;
}

/* For the gift's garden (src/gift/art/garden): one corner's bough by itself, and a tree wherever it is wanted. */
export const corner = (w: number, side: 0 | 1): string => defs() + boughs(w, false, side);
export const treeAt = tree;
