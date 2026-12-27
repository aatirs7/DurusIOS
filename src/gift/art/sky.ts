import { GIFT_SKY } from "../../theme/tokens";

/*
  The drawings of the welcome's own world, as SVG markup: no React here and
  no colors of its own (GIFT_SKY in theme/tokens).

  horizon   her places standing on one line across the water: green peaks
            with a pavilion, a pink stone mosque with two tall minarets, a
            needle of a tower beside a sail, and a lakefront skyline. They
            are one skyline on purpose: nothing says which comes first.
  lamps     only the lit windows of that skyline, to be uncovered.
  deep      the clouds of light the camera comes up into.
  moon      a crescent with its dark side faintly showing.
  wisp      thin cloud that crosses it.
*/
const N = GIFT_SKY;
const n = (v: number) => String(Math.round(v * 10) / 10);
export const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export type Time = "night" | "dawn";

const rect = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
/* An onion dome with its finial, standing on y, r wide each side. */
const dome = (x: number, y: number, r: number) =>
  `M${n(x - r * 0.8)} ${n(y)}C${n(x - r * 1.35)} ${n(y - r * 0.8)} ${n(x - r * 0.55)} ${n(y - r * 1.35)} ${n(x)} ${n(y - r * 1.95)}C${n(x + r * 0.55)} ${n(y - r * 1.35)} ${n(x + r * 1.35)} ${n(y - r * 0.8)} ${n(x + r * 0.8)} ${n(y)}z${rect(x - 0.45, y - r * 2.6, 0.9, r * 0.8)}`;

/* The height of the horizon drawing for a screen w wide, and where the water starts in it. */
export function ground(w: number) {
  const u = w / 393;
  return { u, tall: 330 * u, line: 190 * u };
}

/* The places, in units where the screen is 393 wide and y grows down from the drawing's top; the waterline is 190. */
const BASE = 190;
const peak = (x: number, half: number, top: number, lean: number) =>
  `M${x - half} ${BASE}C${x - half * 0.72} ${BASE - top * 0.35} ${x - half * 0.62} ${BASE - top * 0.86} ${x - half * 0.2 + lean} ${BASE - top}C${x + half * 0.12 + lean} ${BASE - top * 1.05} ${x + half * 0.42} ${BASE - top * 0.8} ${x + half * 0.56} ${BASE - top * 0.44}C${x + half * 0.7} ${BASE - top * 0.24} ${x + half * 0.86} ${BASE - top * 0.12} ${x + half} ${BASE}z`;

function peaksFar(): string {
  return peak(8, 26, 96, 2) + peak(42, 30, 122, -3) + peak(78, 24, 84, 3) + peak(104, 20, 54, 0) + peak(392, 34, 40, 0) + peak(214, 60, 26, 0);
}
function peaksNear(): string {
  return peak(-4, 24, 60, 0) + peak(24, 24, 78, 2) + peak(62, 26, 62, -2);
}
/* A three roofed pavilion at the foot of the peaks. */
function pavilion(): string {
  const x = 88;
  let d = "";
  for (const [y, half] of [
    [174, 13],
    [163, 10.5],
    [153, 8],
  ] as const) {
    d += `M${x - half - 3} ${y - 1.5}Q${x - half * 0.5} ${y - 2} ${x} ${y - 7}Q${x + half * 0.5} ${y - 2} ${x + half + 3} ${y - 1.5}Q${x + half} ${y + 1} ${x + half - 1} ${y + 1}H${x - half + 1}Q${x - half} ${y + 1} ${x - half - 3} ${y - 1.5}z`;
    d += rect(x - half * 0.62, y, half * 1.24, 16);
  }
  return d + rect(x - 0.5, 138, 1, 9);
}
function mosque(): string {
  let d = rect(124, 158, 72, 32) + rect(149, 144, 22, 46);
  /* Two tall minarets with their balconies and domes. */
  for (const x of [130, 190]) d += rect(x - 3.6, 92, 7.2, 98) + rect(x - 5.4, 121, 10.8, 2.2) + rect(x - 5.4, 94, 10.8, 2.4) + dome(x, 93, 5.2);
  return d + dome(160, 145, 11.5) + dome(141.5, 158, 7.4) + dome(178.5, 158, 7.4) + rect(112, 176, 96, 14);
}
function needle(): string {
  const x = 238;
  let d = "";
  let y = BASE;
  for (const [half, tall] of [
    [12, 34],
    [9.4, 30],
    [7, 30],
    [4.8, 28],
    [2.8, 24],
    [1.3, 20],
    [0.5, 18],
  ] as const) {
    d += rect(x - half, y - tall, half * 1.55, tall) + rect(x - half * 0.3, y - tall + 5, half * 1.3, tall - 5);
    y -= tall;
  }
  /* The sail on its island, and low towers between. */
  d += `M262 ${BASE}V124C276 134 283 158 283 ${BASE}z` + rect(261.2, 112, 1.2, 78);
  for (const [a, b, c] of [
    [214, 9, 34],
    [224, 5, 48],
    [252, 7, 44],
    [286, 8, 26],
  ] as const)
    d += rect(a, BASE - c, b, c);
  return d;
}
function lakefront(): string {
  let d = "";
  /* A stepped tower with two antennas, and one that tapers. */
  d += rect(304, 118, 7, 72) + rect(311, 88, 7, 102) + rect(318, 104, 6, 86) + rect(312.2, 66, 1, 24) + rect(316, 70, 1, 20);
  d += `M352 ${BASE}L354.6 98H364.4L367 ${BASE}z` + rect(356.4, 74, 1, 26) + rect(361.6, 78, 1, 22);
  /* The slanted diamond roof, the pointed one and their neighbors. */
  d += `M330 ${BASE}V138L337 126L344 140V${BASE}z` + `M374 ${BASE}V146L379 132L384 146V${BASE}z`;
  for (const [a, b, c] of [
    [296, 8, 38],
    [325, 6, 44],
    [344, 8, 52],
    [367, 7, 36],
    [384, 12, 44],
  ] as const)
    d += rect(a, BASE - c, b, c);
  return d;
}
/* One place of the skyline by itself, for the door's enamels: its outline, and the box it stands in (x from, x to, top; all stand on 190). */
export function emblem(look: string): { d: string; x0: number; x1: number; top: number } | null {
  const wheel = `M360 168a14 14 0 1 0 -28 0a14 14 0 1 0 28 0zM357.6 168a11.6 11.6 0 1 1 -23.2 0a11.6 11.6 0 1 1 23.2 0z`;
  if (look === "jade") return { d: pavilion() + peak(24, 24, 78, 2) + peak(56, 24, 62, -2) + peak(116, 20, 58, 0), x0: 4, x1: 132, top: 108 };
  if (look === "mughal") return { d: mosque(), x0: 104, x1: 216, top: 78 };
  if (look === "dubai") return { d: needle(), x0: 206, x1: 300, top: 6 };
  if (look === "chicago") return { d: lakefront() + pier() + wheel, x0: 294, x1: 398, top: 64 };
  return null;
}
/* The Ferris wheel on its pier, in front of the skyline. */
function pier(): string {
  let d = rect(322, 187, 80, 5);
  for (let i = 0; i < 10; i++) d += rect(324 + i * 8, 191, 1.4, 5);
  return d + `M341 188L346 168L351 188H349L346 173L343 188z`;
}

export function horizon(w: number, time: Time): string {
  const c = N[time];
  const { u, tall } = ground(w);
  const H = tall / u;
  const id = `gift-h-${time}`;
  let shine = "";
  for (let i = 0; i < 80; i++) {
    const y = BASE + 5 + Math.pow(rnd(i + 900), 1.7) * 112;
    const len = 5 + rnd(i + 940) * 24 + (y - BASE) * 0.16;
    const x = rnd(i + 980) * 393;
    shine += `M${n(x)} ${n(y)}h${n(len)}`;
  }
  return `<defs>
<radialGradient id="${id}g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${c.ember}" stop-opacity="${time === "night" ? 0.62 : 0.95}"/><stop offset="0.35" stop-color="${c.glow}" stop-opacity="0.45"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}f" x1="0" y1="60" x2="0" y2="${BASE}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c.far}"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0.75"/></linearGradient>
<linearGradient id="${id}m" x1="0" y1="60" x2="0" y2="${BASE}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c.near}"/><stop offset="1" stop-color="${c.mid2}"/></linearGradient>
<linearGradient id="${id}w" x1="0" y1="${BASE}" x2="0" y2="${n(H)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c.shine}"/><stop offset="0.3" stop-color="${c.water}"/><stop offset="1" stop-color="${time === "night" ? c.near : c.mid2}"/></linearGradient>
<linearGradient id="${id}r" x1="0" y1="${BASE}" x2="0" y2="${BASE + 90}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c.near}" stop-opacity="0.6"/><stop offset="1" stop-color="${c.near}" stop-opacity="0"/></linearGradient>
</defs>
<g transform="scale(${u})">
<ellipse cx="196" cy="${BASE}" rx="270" ry="${BASE}" fill="url(#${id}g)"/>
<path d="${peaksFar()}" fill="url(#${id}f)"/>
<path d="${peaksNear()}" fill="${c.mid2}" opacity="0.9"/>
<path d="${pavilion()}${mosque()}${needle()}${lakefront()}" fill="url(#${id}m)"/>
<path d="${rect(0, BASE - 3, 393, 4)}" fill="${c.near}"/>
<path d="${rect(0, BASE, 393, H - BASE)}" fill="url(#${id}w)"/>
<g transform="translate(0 ${BASE * 1.52}) scale(1 -0.52)"><path d="${pavilion()}${mosque()}${needle()}${lakefront()}${peaksNear()}" fill="url(#${id}m)" opacity="0.42"/></g>
<path d="${shine}" stroke="${c.shine}" stroke-width="1" stroke-linecap="round" opacity="0.5" fill="none"/>
<path d="${pier()}" fill="${c.near}"/>
<circle cx="346" cy="168" r="14" fill="none" stroke="${time === "night" ? c.glow : c.near}" stroke-width="1.2"/>
<path d="${Array.from({ length: 8 }, (_, i) => `M346 168L${n(346 + 14 * Math.cos((i * Math.PI) / 4))} ${n(168 + 14 * Math.sin((i * Math.PI) / 4))}`).join("")}" stroke="${time === "night" ? c.glow : c.near}" stroke-width="0.5"/>
</g>`;
}

/* The lit windows, the lamps along the shore and their long reflections, by themselves. */
export function lamps(w: number): string {
  const { u } = ground(w);
  const g = N.light;
  let warm = "";
  let cool = "";
  const pane = (x: number, y: number, s: number, k: number) => {
    if (k > 0.8) cool += rect(x, y, s, s * 1.3);
    else warm += rect(x, y, s, s * 1.3);
  };
  const block = (x: number, y0: number, wd: number, seed: number, keep = 0.5) => {
    for (let y = y0; y < BASE - 6; y += 4.4) for (let x1 = x + 1; x1 < x + wd - 1.2; x1 += 2.7) if (rnd(seed + y * 3.1 + x1 * 7.7) < keep) pane(x1, y, 1.15, rnd(seed + y + x1 * 2));
  };
  block(304, 122, 7, 1);
  block(311, 94, 7, 2);
  block(318, 108, 6, 3);
  block(355, 104, 9, 4);
  block(331, 144, 12, 5);
  block(375, 150, 8, 6);
  block(344, 142, 8, 7);
  block(296, 156, 8, 8);
  block(384, 150, 9, 9);
  block(229, 160, 17, 10, 0.55);
  block(232, 128, 11, 11, 0.55);
  block(234, 96, 7, 12, 0.6);
  block(236, 60, 3.6, 13, 0.7);
  block(224, 146, 5, 14);
  block(252, 150, 7, 15);
  /* The sail's ribs. */
  for (let i = 0; i < 9; i++) warm += rect(264, 134 + i * 6, 5 + i * 1.35, 0.9);
  /* The mosque's arches and the ring of each minaret. */
  const arch = (x: number, y: number, a: number, h: number) => (warm += `M${n(x - a)} ${n(y)}v${n(-h)}q${n(a * 0.1)} ${n(-a * 1.1)} ${n(a)} ${n(-a * 1.7)}q${n(a * 0.9)} ${n(a * 0.6)} ${n(a)} ${n(a * 1.7)}v${n(h)}z`);
  arch(160, 188, 6, 20);
  for (const x of [118, 126, 134, 142, 178, 186, 194, 202]) arch(x, 188, 2.2, 5);
  for (const x of [130, 190]) warm += rect(x - 4.6, 119, 9.2, 1.2) + rect(x - 4.6, 92, 9.2, 1.2) + rect(x - 0.7, 104, 1.4, 5);
  /* The pavilion's rooms. */
  for (const y of [177, 166, 156]) for (const x of [84, 88, 92]) warm += rect(x - 0.9, y, 1.8, 3.6);
  let dots = "";
  for (let i = 0; i < 46; i++) dots += `<circle cx="${n(4 + i * 8.5)}" cy="${n(BASE - 1 + rnd(i) * 0.8)}" r="${n(0.7 + rnd(i + 60) * 0.7)}"/>`;
  for (let i = 0; i < 16; i++) dots += `<circle cx="${n(346 + 14 * Math.cos((i * Math.PI) / 8))}" cy="${n(168 + 14 * Math.sin((i * Math.PI) / 8))}" r="1.1"/>`;
  let trail = "";
  for (const [x, wide, reach] of [
    [88, 9, 46],
    [130, 6, 60],
    [160, 14, 84],
    [190, 6, 60],
    [238, 12, 104],
    [272, 12, 56],
    [312, 10, 74],
    [346, 16, 62],
    [361, 9, 70],
  ] as const)
    for (let y = BASE + 4, i = 0; y < BASE + reach; y += 4.2, i++) {
      const f = 1 - (y - BASE) / reach;
      const half = wide * (0.35 + 0.65 * rnd(x + i)) * (0.55 + 0.45 * f);
      trail += `<path d="M${n(x - half + (rnd(x * 2 + i) - 0.5) * 7)} ${n(y)}h${n(half * 2)}" stroke-opacity="${n(0.15 + f * 0.6)}"/>`;
    }
  return `<g transform="scale(${u})"><path d="${warm}" fill="${g.warm}"/><path d="${cool}" fill="${g.cool}"/><g fill="${g.goldPale}">${dots}</g><path d="${dome(160, 145, 11.5)}${dome(141.5, 158, 7.4)}${dome(178.5, 158, 7.4)}${dome(130, 93, 5.2)}${dome(190, 93, 5.2)}" fill="${g.warm}" opacity="0.38"/><g stroke="${g.warm}" stroke-width="1.3" stroke-linecap="round" fill="none">${trail}</g></g>`;
}

/* ---------- The deep sky ---------- */

const puff = (id: string, color: string, o: number) => `<radialGradient id="gift-d-${id}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${color}" stop-opacity="${o}"/><stop offset="0.45" stop-color="${color}" stop-opacity="${n(o * 45) as unknown as number}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`.replace(/stop-opacity="([\d.]+)"\/><stop offset="1"/, (_, v) => `stop-opacity="${Number(v) / 100}"/><stop offset="1"`);

/* A river of light from the lower left to the upper right: many soft clouds along one line, dark lanes down its middle, and star dust thick inside it. */
export function deep(w: number, h: number): string {
  const c = N.deep;
  const kinds = ["violet", "rose", "teal", "blue", "gold"] as const;
  const defs = kinds.map((k) => puff(k, c[k], k === "gold" ? 0.34 : k === "blue" ? 0.42 : 0.36)).join("") + puff("dust", c.dust, 0.6);
  const at = (t: number, off: number) => {
    const x = -0.15 * w + t * 1.3 * w;
    const y = h * (0.98 - t * 0.98) + Math.sin(t * 5.2) * h * 0.05;
    return [x + off * h * 0.52, y + off * w * 0.75] as const;
  };
  let clouds = "";
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    const [x, y] = at(t, (rnd(i) - 0.5) * 0.52);
    const r = w * (0.2 + rnd(i + 70) * 0.28);
    const k = kinds[Math.floor(rnd(i + 140) * (Math.abs(t - 0.5) < 0.24 ? 5 : 4))];
    clouds += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r)}" ry="${n(r * (0.45 + rnd(i + 210) * 0.4))}" transform="rotate(${n(-52 + (rnd(i + 260) - 0.5) * 34)} ${n(x)} ${n(y)})" fill="url(#gift-d-${k})"/>`;
  }
  let lanes = "";
  for (let i = 0; i < 20; i++) {
    const t = 0.05 + (i / 20) * 0.95;
    const [x, y] = at(t, (rnd(i + 300) - 0.5) * 0.12);
    const r = w * (0.1 + rnd(i + 330) * 0.13);
    lanes += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r)}" ry="${n(r * 0.3)}" transform="rotate(${n(-54 + (rnd(i + 360) - 0.5) * 50)} ${n(x)} ${n(y)})" fill="url(#gift-d-dust)"/>`;
  }
  let dust = "";
  for (let i = 0; i < 420; i++) {
    const s = rnd(i + 400) + rnd(i + 900) - 1;
    const [x, y] = at(rnd(i + 1400), s * 0.42);
    if (x < 0 || x > w || y < 0 || y > h) continue;
    const r = 0.25 + Math.pow(rnd(i + 1900), 4) * 0.8;
    dust += `M${n(x)} ${n(y)}h${(r * 2).toFixed(1)}v${(r * 2).toFixed(1)}h${(-r * 2).toFixed(1)}z`;
  }
  return `<defs>${defs}<linearGradient id="gift-d-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.top}"/><stop offset="0.6" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.low}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#gift-d-sky)"/>${clouds}${lanes}<path d="${dust}" fill="${N.light.star}" opacity="0.75"/>`;
}

/* One depth of stars over w by h. `near`: fewer, larger, with a soft halo and a cross of light on the brightest. */
export function stars(w: number, h: number, depth: 0 | 1 | 2): string {
  const L = N.light;
  const count = Math.round(([150, 60, 16][depth] * h) / 852);
  const tints = [L.star, L.star, L.cool, L.warm, L.blush];
  const by: Record<string, string> = {};
  let big = "";
  for (let i = 0; i < count; i++) {
    const k = i + depth * 3000 + 11;
    const x = rnd(k) * w;
    const y = rnd(k + 777) * h;
    const c = tints[Math.floor(rnd(k + 1555) * tints.length)];
    const r = [0.45, 0.8, 1.5][depth] * (0.7 + rnd(k + 2333) * 0.7);
    if (depth < 2) by[c] = (by[c] ?? "") + `M${n(x - r)} ${n(y)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(r * 2).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-r * 2).toFixed(2)} 0z`;
    else {
      const a = r * 7;
      big += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 5)}" fill="${c}" opacity="0.08"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 2.4)}" fill="${c}" opacity="0.18"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}"/><path d="M${n(x - a)} ${n(y)}L${n(x)} ${n(y - r * 0.35)}L${n(x + a)} ${n(y)}L${n(x)} ${n(y + r * 0.35)}zM${n(x)} ${n(y - a)}L${n(x + r * 0.35)} ${n(y)}L${n(x)} ${n(y + a)}L${n(x - r * 0.35)} ${n(y)}z" fill="${c}" opacity="0.6"/>`;
    }
  }
  return Object.entries(by).map(([c, d]) => `<path d="${d}" fill="${c}" opacity="${depth ? 0.95 : 0.7}"/>`).join("") + big;
}

/* A veil of cloud the camera goes up through. */
export function veil(w: number, h: number, seed: number): string {
  const c = N.night;
  let d = "";
  for (let i = 0; i < 12; i++) {
    const x = rnd(seed + i) * w;
    const y = h * (0.32 + rnd(seed + i + 30) * 0.36);
    d += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(w * (0.3 + rnd(seed + i + 60) * 0.3))}" ry="${n(h * (0.14 + rnd(seed + i + 90) * 0.17))}" fill="url(#gift-v-${seed})"/>`;
  }
  return `<defs><radialGradient id="gift-v-${seed}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${c.glow}" stop-opacity="0.34"/><stop offset="0.5" stop-color="${c.shine}" stop-opacity="0.16"/><stop offset="1" stop-color="${c.shine}" stop-opacity="0"/></radialGradient></defs>${d}`;
}

/* ---------- The moon, drawn in a square of side s, and its cloud ---------- */

export function moon(s: number): string {
  const m = N.moon;
  const c = s / 2;
  const r = s * 0.2;
  /* The bright limb: the disc less a larger, shifted circle. */
  const limb = `M${n(c + r * 0.42)} ${n(c - r * 0.907)}A${n(r)} ${n(r)} 0 1 0 ${n(c + r * 0.42)} ${n(c + r * 0.907)}A${n(r * 0.985)} ${n(r * 0.985)} 0 0 1 ${n(c + r * 0.42)} ${n(c - r * 0.907)}z`;
  const spots = [
    [-0.72, -0.2, 0.1],
    [-0.8, 0.14, 0.07],
    [-0.6, 0.42, 0.12],
    [-0.44, -0.66, 0.08],
    [-0.62, 0.05, 0.06],
    [-0.3, 0.8, 0.06],
    [-0.66, -0.46, 0.05],
  ];
  const dark = [
    [0.2, -0.3, 0.2],
    [0.42, 0.2, 0.26],
    [0.05, 0.3, 0.14],
    [0.5, -0.42, 0.12],
  ];
  return `<defs>
<radialGradient id="gift-m-halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${m.lit}" stop-opacity="0.5"/><stop offset="0.4" stop-color="${m.lit}" stop-opacity="0.26"/><stop offset="0.6" stop-color="${m.deep}" stop-opacity="0.09"/><stop offset="1" stop-color="${m.deep}" stop-opacity="0"/></radialGradient>
<radialGradient id="gift-m-dark" cx="0.62" cy="0.5" r="0.62"><stop offset="0" stop-color="${m.dark}"/><stop offset="1" stop-color="${m.earth}"/></radialGradient>
<linearGradient id="gift-m-lit" x1="0" y1="0" x2="1" y2="0.25"><stop offset="0" stop-color="${m.pale}"/><stop offset="0.55" stop-color="${m.lit}"/><stop offset="1" stop-color="${m.deep}"/></linearGradient></defs>
<circle cx="${c}" cy="${c}" r="${c}" fill="url(#gift-m-halo)"/>
<circle cx="${c}" cy="${c}" r="${n(r)}" fill="url(#gift-m-dark)"/>
${dark.map(([x, y, q]) => `<circle cx="${n(c + x * r)}" cy="${n(c + y * r)}" r="${n(q * r)}" fill="${m.earth}" opacity="0.55"/>`).join("")}
<path d="${limb}" fill="url(#gift-m-lit)"/>
${spots.map(([x, y, q]) => `<circle cx="${n(c + x * r)}" cy="${n(c + y * r)}" r="${n(q * r)}" fill="${m.crater}" opacity="0.32"/><circle cx="${n(c + x * r - q * r * 0.18)}" cy="${n(c + y * r - q * r * 0.18)}" r="${n(q * r * 0.72)}" fill="${m.deep}" opacity="0.4"/>`).join("")}`;
}

/* A long thin wisp of cloud, lit by the moon it crosses. */
export function wisp(w: number, h: number, seed: number): string {
  let d = "";
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const thick = Math.sin(t * Math.PI);
    d += `<ellipse cx="${n(w * (0.14 + t * 0.72))}" cy="${n(h * (0.5 + (rnd(seed + i) - 0.5) * 0.3))}" rx="${n(w * 0.14)}" ry="${n(h * (0.08 + 0.2 * thick * (0.5 + rnd(seed + i + 20) * 0.5)))}" fill="url(#gift-w-${seed})"/>`;
  }
  return `<defs><radialGradient id="gift-w-${seed}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${N.moon.lit}" stop-opacity="0.34"/><stop offset="0.4" stop-color="${N.night.shine}" stop-opacity="0.3"/><stop offset="1" stop-color="${N.night.shine}" stop-opacity="0"/></radialGradient></defs>${d}`;
}
