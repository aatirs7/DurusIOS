import { SCENE_ART, SCENE_SKY } from "../../theme/tokens";

/*
  The Andalusian courtyard, as SVG markup for a w by h window. Pure: no React,
  no colours of its own (SCENE_ART in theme/tokens).

  Back to front: a warm light in the top right corner, far hills, a tower and
  cypresses in the haze, an arcade of slender columns under horseshoe arches,
  the marble floor with its rill, a low fountain, an orange tree at each
  side, and along the foot a band of zellij: eight pointed stars in blue,
  white and gold. Everything is measured up from the foot, so the band always
  sits just above the tab bar.

  `foot` is the room kept clear under the band (the tab bar, or the buttons
  of the pass moment), `k` scales the drawing, `bays` is how many arches
  stand across it (odd, so the fountain has one to itself) and `far` fades
  what stands behind the roofs.
*/
const A = SCENE_ART.andalus;
const SKY = SCENE_SKY.andalus;

export type Opts = { foot?: number; k?: number; bays?: number; far?: number };

const f = (n: number): string => (Number.isFinite(n) ? n : 0).toFixed(1);
/* A fixed scatter: the same spots every time. */
const rnd = (i: number, seed = 0): number => {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* An eight pointed star (two overlapping squares) as one closed path. */
export function star(cx: number, cy: number, r: number, turn = 0): string {
  let d = "";
  for (let i = 0; i < 16; i++) {
    const a = turn + (i * Math.PI) / 8;
    const q = i % 2 ? r * 0.7654 : r;
    d += `${i ? "L" : "M"}${f(cx + q * Math.cos(a))} ${f(cy + q * Math.sin(a))}`;
  }
  return `${d}Z`;
}

/* Where things stand, shared with the scene's moving parts so they line up at every size. */
export function layout(w: number, h: number, o: Opts = {}) {
  const s = Math.min(w / 393, h / 852) * (o.k ?? 1);
  const base = h - (o.foot ?? 84);
  /* The band: an odd count of stars, so one sits under the fountain. */
  let n = Math.max(5, Math.round(w / (42 * s)));
  if (n % 2 === 0) n -= 1;
  const pitch = w / n;
  const bandBot = base - 8 * s;
  const bandTop = bandBot - pitch;
  const starR = pitch / 2 - 4.6 * s;
  const stars = Array.from({ length: n }, (_, i) => ({ x: pitch * (i + 0.5), y: bandTop + pitch / 2, r: starR }));
  const floorBot = bandTop - 5 * s;
  const floorTop = floorBot - 31 * s;
  /* The arcade: five bays, the fountain in the middle one. */
  const bays = o.bays ?? 5;
  const bay = w / bays;
  const impostW = bay * 0.2;
  const impostY = floorTop - 54 * s;
  const lean = (22 * Math.PI) / 180;
  const half = (bay - impostW) / 2;
  const r = half / Math.cos(lean);
  const archCy = impostY - r * Math.sin(lean);
  const apex = archCy - r;
  const wallTop = apex - 12 * s;
  const roofTop = wallTop - 9 * s;
  /* The fountain. */
  const cx = w / 2;
  const poolY = floorTop + 19 * s;
  const rimY = poolY - 47 * s;
  const bowlRx = 45 * s;
  const jetY = rimY - 7 * s;
  return { s, base, n, pitch, bandTop, bandBot, starR, stars, floorBot, floorTop, bays, bay, impostW, impostY, half, r, archCy, apex, wallTop, roofTop, cx, poolY, rimY, bowlRx, jetY };
}

/* A circle and a turned ellipse as path pieces, so a whole mass of foliage is one path. */
const disc = (x: number, y: number, r: number): string => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
const leafAt = (x: number, y: number, rx: number, ry: number, deg: number): string => {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a) * rx;
  const uy = Math.sin(a) * rx;
  return `M${f(x - ux)} ${f(y - uy)}A${f(rx)} ${f(ry)} ${f(deg)} 1 0 ${f(x + ux)} ${f(y + uy)}A${f(rx)} ${f(ry)} ${f(deg)} 1 0 ${f(x - ux)} ${f(y - uy)}Z`;
};

/* An orange tree: a forked trunk and a wide, loose crown, lit from the upper right, hung with fruit and a little blossom. */
function tree(tx: number, ground: number, s: number, seed: number, flip: number): string {
  const R = 40 * s;
  const cy = ground - 60 * s - R * 0.5;
  /* The crown is wider than it is tall, and a little lopsided. */
  const wide = 1.2;
  const tall = 0.84;
  let out = "";
  out += `<ellipse cx="${f(tx + 3 * s)}" cy="${f(ground)}" rx="${f(26 * s)}" ry="${f(3.4 * s)}" fill="${A.deep}" opacity="0.3"/>`;
  /* Trunk, a little bent, forking into the crown. */
  const fork = cy + R * 0.55;
  out += `<path d="M${f(tx - 3.4 * s)} ${f(ground)}Q${f(tx - 1 * s + flip * 3 * s)} ${f(ground - 26 * s)} ${f(tx - 2.2 * s)} ${f(fork)}L${f(tx - 15 * s)} ${f(cy + R * 0.1)}L${f(tx - 12.5 * s)} ${f(cy + R * 0.06)}L${f(tx)} ${f(fork - 5 * s)}L${f(tx + 11 * s)} ${f(cy)}L${f(tx + 13.5 * s)} ${f(cy + R * 0.05)}L${f(tx + 2.6 * s)} ${f(fork)}Q${f(tx + 3.2 * s + flip * 3 * s)} ${f(ground - 26 * s)} ${f(tx + 3.6 * s)} ${f(ground)}Z" fill="${A.trunk}"/>`;
  let deep = "";
  let mid = "";
  let light = "";
  let under = "";
  let flecksA = "";
  let flecksB = "";
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + rnd(i, seed) * 0.5;
    const d = R * (0.4 + rnd(i, seed + 1) * 0.26);
    deep += disc(tx + Math.cos(a) * d * wide, cy + Math.sin(a) * d * tall, R * (0.36 + rnd(i, seed + 2) * 0.2));
  }
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rnd(i, seed + 9) * 0.3;
    const d = R * (0.84 + rnd(i, seed + 10) * 0.26);
    deep += leafAt(tx + Math.cos(a) * d * wide, cy + Math.sin(a) * d * tall, 5.6 * s, 2.3 * s, (a * 180) / Math.PI + 50 + rnd(i, seed + 11) * 80);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rnd(i, seed + 3);
    const d = R * (0.18 + rnd(i, seed + 4) * 0.36);
    mid += disc(tx + R * 0.12 + Math.cos(a) * d * wide, cy - R * 0.14 + Math.sin(a) * d * tall, R * (0.22 + rnd(i, seed + 5) * 0.14));
  }
  for (let i = 0; i < 7; i++) {
    const a = -2.2 + rnd(i, seed + 6) * 2.4;
    const d = R * (0.25 + rnd(i, seed + 7) * 0.5);
    light += disc(tx + R * 0.2 + Math.cos(a) * d * wide, cy - R * 0.12 + Math.sin(a) * d * tall, R * (0.1 + rnd(i, seed + 8) * 0.09));
  }
  for (let i = 0; i < 6; i++) under += disc(tx - R * 0.62 + i * R * 0.2, cy + R * (0.36 + rnd(i, seed + 17) * 0.14), R * 0.28);
  for (let i = 0; i < 52; i++) {
    const a = rnd(i, seed + 18) * Math.PI * 2;
    const d = R * Math.sqrt(rnd(i, seed + 19)) * 0.94;
    const lx = tx + Math.cos(a) * d * wide;
    const ly = cy + Math.sin(a) * d * tall;
    const el = leafAt(lx, ly, 4.6 * s, 1.9 * s, rnd(i, seed + 20) * 180);
    if (ly < cy + R * 0.1 && i % 3 !== 0) flecksA += el;
    else flecksB += el;
  }
  out += `<path d="${deep}" fill="${A.leafDeep}"/>`;
  out += `<path d="${mid}" fill="${A.leaf}" fill-opacity="0.9"/>`;
  out += `<path d="${under}" fill="${A.tileDeep}" fill-opacity="0.16"/>`;
  out += `<path d="${light}" fill="${A.leafLight}" fill-opacity="0.4"/>`;
  out += `<path d="${flecksA}" fill="${A.leafLight}" fill-opacity="0.7"/><path d="${flecksB}" fill="${A.leafDeep}" fill-opacity="0.75"/>`;
  /* Oranges, each with a small light on it, and a few blossoms. */
  let fruit = "";
  let shine = "";
  let bloom = "";
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd(i, seed + 12) * 0.9;
    const d = R * (0.28 + rnd(i, seed + 13) * 0.5);
    const ox = tx + Math.cos(a) * d * wide;
    const oy = cy + R * 0.1 + Math.sin(a) * d * tall * 0.9;
    const or = (3.5 + rnd(i, seed + 14) * 1.2) * s;
    fruit += disc(ox, oy, or);
    shine += disc(ox + or * 0.3, oy - or * 0.35, or * 0.38);
  }
  for (let i = 0; i < 9; i++) {
    const a = rnd(i, seed + 15) * Math.PI * 2;
    const d = R * (0.3 + rnd(i, seed + 16) * 0.6);
    bloom += disc(tx + Math.cos(a) * d * wide, cy + Math.sin(a) * d * tall, 1.5 * s);
  }
  out += `<path d="${fruit}" fill="${A.orange}"/><path d="${shine}" fill="${A.blush}" fill-opacity="0.7"/><path d="${bloom}" fill="${A.blossom}" fill-opacity="0.9"/>`;
  return out;
}

const cache = new Map<string, string>();

export function scenery(w: number, h: number, o: Opts = {}): string {
  const key = `${w}x${h}:${o.foot ?? 84}:${o.k ?? 1}:${o.bays ?? 5}:${o.far ?? 1}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const L = layout(w, h, o);
  const { s, cx } = L;
  let out = "";

  out += `<defs>
<radialGradient id="andalusSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${A.glow}" stop-opacity="0.85"/><stop offset="0.45" stop-color="${A.glow}" stop-opacity="0.3"/><stop offset="1" stop-color="${A.glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="andalusHill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.hill}" stop-opacity="0.75"/><stop offset="1" stop-color="${A.hill}" stop-opacity="0.1"/></linearGradient>
<linearGradient id="andalusTower" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.arch}" stop-opacity="0.85"/><stop offset="1" stop-color="${A.stone}" stop-opacity="0.6"/></linearGradient>
<linearGradient id="andalusWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.stone}"/><stop offset="1" stop-color="${A.arch}"/></linearGradient>
<linearGradient id="andalusInner" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.deep}"/><stop offset="0.75" stop-color="${A.shade}"/><stop offset="1" stop-color="${A.shade}"/></linearGradient>
<linearGradient id="andalusRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.roof}" stop-opacity="0.6"/><stop offset="1" stop-color="${A.roof}" stop-opacity="0.92"/></linearGradient>
<linearGradient id="andalusFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.arch}"/><stop offset="1" stop-color="${A.tileWhite}"/></linearGradient>
<linearGradient id="andalusHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY.mid}" stop-opacity="0.42"/><stop offset="1" stop-color="${SKY.mid}" stop-opacity="0"/></linearGradient>
<linearGradient id="andalusWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.spray}"/><stop offset="1" stop-color="${A.water}"/></linearGradient>
<linearGradient id="andalusBowl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${A.tileWhite}"/><stop offset="0.55" stop-color="${A.stone}"/><stop offset="1" stop-color="${A.shade}"/></linearGradient>
<linearGradient id="andalusPlinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.stone}"/><stop offset="1" stop-color="${A.shade}"/></linearGradient>
</defs>`;

  /* The warm light in the top right corner. */
  const sunR = w * 0.62;
  out += `<circle cx="${f(w * 0.9)}" cy="${f(h * 0.045)}" r="${f(sunR)}" fill="url(#andalusSun)"/>`;

  /* What stands behind the roofs. */
  out += `<g opacity="${f(o.far ?? 1)}">`;
  /* Far hills. */
  const ridge = L.roofTop - 20 * s;
  let hill = `M0 ${f(L.wallTop)}`;
  for (let i = 0; i <= 24; i++) {
    const x = (w * i) / 24;
    const t = i / 24;
    const y = ridge - 22 * s * Math.sin(t * 3.1 + 0.5) * Math.sin(t * 3.1 + 0.5) - 9 * s * Math.sin(t * 11 + 1.2) - 4 * s * Math.sin(t * 23);
    hill += `L${f(x)} ${f(y)}`;
  }
  out += `<path d="${hill}L${f(w)} ${f(L.wallTop)}Z" fill="url(#andalusHill)"/>`;

  /* A tower and a lower one behind the roofs, pale in the haze. */
  const tower = (tx: number, tw: number, top: number) => {
    let d = `M${f(tx - tw / 2)} ${f(L.wallTop)}V${f(top)}`;
    const teeth = 5;
    const step = tw / (teeth * 2 - 1);
    for (let i = 0; i < teeth; i++) {
      const x = tx - tw / 2 + i * 2 * step;
      d += `V${f(top - 4 * s)}H${f(x + step)}V${f(top)}`;
      if (i < teeth - 1) d += `H${f(x + 2 * step)}`;
    }
    d += `V${f(L.wallTop)}Z`;
    let t = `<path d="${d}" fill="url(#andalusTower)"/>`;
    /* A pair of small arched windows. */
    const wy = top + 14 * s;
    for (const dx of [-0.16, 0.16]) {
      const x = tx + dx * tw;
      t += `<path d="M${f(x - 2.2 * s)} ${f(wy + 9 * s)}V${f(wy + 2 * s)}A${f(2.2 * s)} ${f(2.4 * s)} 0 0 1 ${f(x + 2.2 * s)} ${f(wy + 2 * s)}V${f(wy + 9 * s)}Z" fill="${A.deep}" opacity="0.45"/>`;
    }
    return t;
  };
  out += tower(w * 0.705, 44 * s, L.roofTop - 40 * s);
  out += tower(w * 0.3, 34 * s, L.roofTop - 20 * s);

  /* Cypresses standing behind the arcade. */
  const cyp = (x: number, tall: number, wide: number, op: number) =>
    `<path d="M${f(x)} ${f(L.wallTop - tall)}C${f(x + wide * 0.5)} ${f(L.wallTop - tall * 0.7)} ${f(x + wide)} ${f(L.wallTop - tall * 0.25)} ${f(x + wide * 0.7)} ${f(L.wallTop)}H${f(x - wide * 0.7)}C${f(x - wide)} ${f(L.wallTop - tall * 0.25)} ${f(x - wide * 0.5)} ${f(L.wallTop - tall * 0.7)} ${f(x)} ${f(L.wallTop - tall)}Z" fill="${A.cypress}" opacity="${op}"/>`;
  out += cyp(w * 0.175, 58 * s, 7 * s, 0.55) + cyp(w * 0.235, 42 * s, 6 * s, 0.42) + cyp(w * 0.86, 52 * s, 7 * s, 0.5) + cyp(w * 0.56, 36 * s, 5.5 * s, 0.36) + cyp(w * 0.61, 48 * s, 6 * s, 0.42);
  out += "</g>";

  /* The gallery's shade behind the columns, with a faint tiled dado on its back wall. */
  out += `<rect x="0" y="${f(L.apex - 2 * s)}" width="${f(w)}" height="${f(L.floorTop - L.apex + 2 * s)}" fill="url(#andalusInner)"/>`;
  let doors = "";
  for (let i = 0; i < L.bays; i++) {
    const ax = L.bay * (i + 0.5);
    const dr = L.r * 0.4;
    const dyTop = L.impostY + 14 * s;
    doors += `M${f(ax - dr * 0.9)} ${f(L.floorTop)}V${f(dyTop + dr * 1.3)}A${f(dr)} ${f(dr)} 0 1 1 ${f(ax + dr * 0.9)} ${f(dyTop + dr * 1.3)}V${f(L.floorTop)}Z`;
  }
  out += `<path d="${doors}" fill="${A.stone}" opacity="0.5"/>`;
  out += `<rect x="0" y="${f(L.floorTop - 20 * s)}" width="${f(w)}" height="${f(20 * s)}" fill="${A.dado}" opacity="0.62"/>`;
  out += `<rect x="0" y="${f(L.floorTop - 21.4 * s)}" width="${f(w)}" height="${f(1.4 * s)}" fill="${A.tileGold}" opacity="0.5"/>`;

  /* The roof's eave, then the wall with its five horseshoe openings cut out of it. */
  let ticks = "";
  for (let x = 2 * s; x < w; x += 5.5 * s) ticks += `M${f(x)} ${f(L.roofTop + 1.5 * s)}V${f(L.wallTop)}`;
  out += `<rect x="${f(-2)}" y="${f(L.roofTop)}" width="${f(w + 4)}" height="${f(L.wallTop - L.roofTop)}" fill="url(#andalusRoof)"/>`;
  out += `<path d="${ticks}" stroke="${A.deep}" stroke-width="${f(0.8 * s)}" opacity="0.35" fill="none"/>`;
  let wall = `M-2 ${f(L.wallTop)}H${f(w + 2)}V${f(L.impostY)}H-2Z`;
  let trim = "";
  let outer = "";
  let frames = "";
  for (let i = 0; i < L.bays; i++) {
    const ax = L.bay * (i + 0.5);
    const arc = `M${f(ax - L.half)} ${f(L.impostY)}A${f(L.r)} ${f(L.r)} 0 1 1 ${f(ax + L.half)} ${f(L.impostY)}`;
    wall += `${arc}Z`;
    trim += arc;
    const r2 = L.r + 4.5 * s;
    const dy = Math.sqrt(Math.max(0, r2 * r2 - Math.pow(Math.min(r2, L.bay / 2 - 1.5 * s), 2)));
    const hx = Math.min(r2, L.bay / 2 - 1.5 * s);
    outer += `M${f(ax - hx)} ${f(L.archCy + dy)}A${f(r2)} ${f(r2)} 0 1 1 ${f(ax + hx)} ${f(L.archCy + dy)}`;
    frames += `M${f(ax - L.bay / 2 + 2.5 * s)} ${f(L.impostY)}V${f(L.apex - 7.5 * s)}H${f(ax + L.bay / 2 - 2.5 * s)}V${f(L.impostY)}`;
  }
  out += `<path d="${wall}" fill="url(#andalusWall)" fill-rule="evenodd"/>`;
  out += `<path d="${frames}" stroke="${A.shade}" stroke-width="${f(0.9 * s)}" fill="none" opacity="0.8"/>`;
  out += `<path d="${outer}" stroke="${A.shade}" stroke-width="${f(1 * s)}" fill="none" opacity="0.9"/>`;
  out += `<path d="${trim}" stroke="${A.tileWhite}" stroke-width="${f(2 * s)}" fill="none" opacity="0.9"/>`;
  out += `<rect x="0" y="${f(L.wallTop)}" width="${f(w)}" height="${f(1.6 * s)}" fill="${A.deep}" opacity="0.4"/>`;
  /* A blue line under the eave and a small star over each column. */
  out += `<rect x="0" y="${f(L.wallTop + 3 * s)}" width="${f(w)}" height="${f(1.6 * s)}" fill="${A.tileBlue}" opacity="0.4"/>`;
  out += `<rect x="0" y="${f(L.wallTop + 5 * s)}" width="${f(w)}" height="${f(0.9 * s)}" fill="${A.tileGold}" opacity="0.55"/>`;
  let spandrel = "";
  for (let i = 0; i <= L.bays; i++) spandrel += star(L.bay * i, L.apex + 9 * s, 4.6 * s);
  out += `<path d="${spandrel}" fill="${A.tileBlue}" opacity="0.38"/>`;

  /* Columns: impost, capital, a slender shaft with its shaded side, a ring and a base. */
  let caps = "";
  let shafts = "";
  let sides = "";
  let rings = "";
  const cw = 4.6 * s;
  for (let i = 0; i <= L.bays; i++) {
    const x = L.bay * i;
    const iw = L.impostW / 2;
    caps += `M${f(x - iw)} ${f(L.impostY - 0.5)}H${f(x + iw)}V${f(L.impostY + 3 * s)}L${f(x + cw / 2 + 0.6 * s)} ${f(L.impostY + 11 * s)}H${f(x - cw / 2 - 0.6 * s)}L${f(x - iw)} ${f(L.impostY + 3 * s)}Z`;
    shafts += `M${f(x - cw / 2)} ${f(L.impostY + 11 * s)}H${f(x + cw / 2)}V${f(L.floorTop)}H${f(x - cw / 2)}Z`;
    sides += `M${f(x + cw * 0.12)} ${f(L.impostY + 11 * s)}H${f(x + cw / 2)}V${f(L.floorTop)}H${f(x + cw * 0.12)}Z`;
    rings += `M${f(x - cw / 2 - 1.2 * s)} ${f(L.impostY + 12.5 * s)}h${f(cw + 2.4 * s)}v${f(1.6 * s)}h${f(-cw - 2.4 * s)}ZM${f(x - cw / 2 - 2.2 * s)} ${f(L.floorTop - 3.4 * s)}h${f(cw + 4.4 * s)}v${f(3.6 * s)}h${f(-cw - 4.4 * s)}Z`;
  }
  out += `<path d="${shafts}" fill="${A.tileWhite}"/><path d="${sides}" fill="${A.shade}" opacity="0.7"/><path d="${caps}" fill="${A.stone}"/><path d="${rings}" fill="${A.arch}"/>`;

  /* Haze over everything behind the floor: thick at the roofs, gone by the column feet. */
  const hazeTop = L.roofTop - 66 * s;
  out += `<rect x="0" y="${f(hazeTop)}" width="${f(w)}" height="${f(L.impostY - hazeTop)}" fill="url(#andalusHaze)"/>`;

  /* The marble floor, its joints running to a point behind the fountain, and the rill down the middle. */
  out += `<rect x="0" y="${f(L.floorTop)}" width="${f(w)}" height="${f(L.floorBot - L.floorTop)}" fill="url(#andalusFloor)"/>`;
  const vy = L.floorTop - 54 * s;
  let joints = `M0 ${f(L.floorTop + 0.4)}H${f(w)}M0 ${f(L.floorTop + 11 * s)}H${f(w)}`;
  for (let i = -6; i <= 6; i++) {
    if (i === 0) continue;
    const xb = cx + i * 46 * s;
    const xt = cx + ((xb - cx) * (L.floorTop - vy)) / (L.floorBot - vy);
    joints += `M${f(xt)} ${f(L.floorTop)}L${f(xb)} ${f(L.floorBot)}`;
  }
  out += `<path d="${joints}" stroke="${A.shade}" stroke-width="${f(0.8 * s)}" fill="none" opacity="0.6"/>`;
  out += `<path d="M${f(cx - 3 * s)} ${f(L.poolY)}L${f(cx - 6.5 * s)} ${f(L.floorBot)}H${f(cx + 6.5 * s)}L${f(cx + 3 * s)} ${f(L.poolY)}Z" fill="url(#andalusWater)"/>`;

  /* The trees stand a little behind the fountain. */
  out += tree(w * 0.075, L.floorTop + 13 * s, s, 1, 1);
  out += tree(w * 0.93, L.floorTop + 15 * s, s, 2, -1);

  /* The fountain: a round pool let into the floor, a short stem, a wide shallow bowl. */
  const py = L.poolY;
  out += `<ellipse cx="${f(cx)}" cy="${f(py + 1.5 * s)}" rx="${f(60 * s)}" ry="${f(9.5 * s)}" fill="${A.shade}" opacity="0.7"/>`;
  out += `<ellipse cx="${f(cx)}" cy="${f(py)}" rx="${f(59 * s)}" ry="${f(9 * s)}" fill="${A.tileWhite}"/>`;
  out += `<ellipse cx="${f(cx)}" cy="${f(py + 0.4 * s)}" rx="${f(53 * s)}" ry="${f(6.8 * s)}" fill="url(#andalusWater)"/>`;
  out += `<ellipse cx="${f(cx)}" cy="${f(py + 0.6 * s)}" rx="${f(30 * s)}" ry="${f(3.2 * s)}" fill="${A.tileBlue}" opacity="0.16"/>`;
  out += `<path d="M${f(cx - 26 * s)} ${f(py - 1.6 * s)}h${f(14 * s)}M${f(cx + 16 * s)} ${f(py + 2.6 * s)}h${f(18 * s)}M${f(cx - 40 * s)} ${f(py + 2 * s)}h${f(10 * s)}" stroke="${A.spray}" stroke-width="${f(1 * s)}" stroke-linecap="round" opacity="0.9" fill="none"/>`;
  /* Stem and foot. */
  out += `<path d="M${f(cx - 9 * s)} ${f(py + 1 * s)}Q${f(cx - 8 * s)} ${f(py - 4 * s)} ${f(cx - 4.2 * s)} ${f(py - 6 * s)}L${f(cx - 3.4 * s)} ${f(L.rimY + 15 * s)}H${f(cx + 3.4 * s)}L${f(cx + 4.2 * s)} ${f(py - 6 * s)}Q${f(cx + 8 * s)} ${f(py - 4 * s)} ${f(cx + 9 * s)} ${f(py + 1 * s)}Q${f(cx)} ${f(py + 3.4 * s)} ${f(cx - 9 * s)} ${f(py + 1 * s)}Z" fill="url(#andalusBowl)"/>`;
  /* Bowl, its water, and the low jet at rest. */
  const ry = L.rimY;
  const bx = L.bowlRx;
  out += `<path d="M${f(cx - bx)} ${f(ry)}C${f(cx - bx * 0.9)} ${f(ry + 11 * s)} ${f(cx - bx * 0.36)} ${f(ry + 16.5 * s)} ${f(cx)} ${f(ry + 17 * s)}C${f(cx + bx * 0.36)} ${f(ry + 16.5 * s)} ${f(cx + bx * 0.9)} ${f(ry + 11 * s)} ${f(cx + bx)} ${f(ry)}Z" fill="url(#andalusBowl)"/>`;
  out += `<path d="M${f(cx - bx * 0.2)} ${f(ry + 16.4 * s)}C${f(cx + bx * 0.4)} ${f(ry + 16 * s)} ${f(cx + bx * 0.9)} ${f(ry + 10 * s)} ${f(cx + bx)} ${f(ry)}C${f(cx + bx * 0.8)} ${f(ry + 8 * s)} ${f(cx + bx * 0.4)} ${f(ry + 13 * s)} ${f(cx - bx * 0.2)} ${f(ry + 16.4 * s)}Z" fill="${A.deep}" opacity="0.28"/>`;
  out += `<ellipse cx="${f(cx)}" cy="${f(ry)}" rx="${f(bx)}" ry="${f(5.2 * s)}" fill="${A.tileWhite}"/>`;
  out += `<ellipse cx="${f(cx)}" cy="${f(ry + 0.5 * s)}" rx="${f(bx - 3.4 * s)}" ry="${f(3.7 * s)}" fill="url(#andalusWater)"/>`;
  out += `<path d="M${f(cx - 1.5 * s)} ${f(ry + 0.5 * s)}V${f(L.jetY)}h${f(3 * s)}V${f(ry + 0.5 * s)}Z" fill="${A.stone}"/>`;
  out += `<path d="M${f(cx)} ${f(L.jetY)}Q${f(cx - 7 * s)} ${f(L.jetY - 9 * s)} ${f(cx - 12 * s)} ${f(ry)}M${f(cx)} ${f(L.jetY)}Q${f(cx + 7 * s)} ${f(L.jetY - 9 * s)} ${f(cx + 12 * s)} ${f(ry)}M${f(cx)} ${f(L.jetY)}Q${f(cx - 3 * s)} ${f(L.jetY - 11 * s)} ${f(cx - 5.5 * s)} ${f(ry)}M${f(cx)} ${f(L.jetY)}Q${f(cx + 3 * s)} ${f(L.jetY - 11 * s)} ${f(cx + 5.5 * s)} ${f(ry)}" stroke="${A.spray}" stroke-width="${f(1.1 * s)}" stroke-linecap="round" fill="none" opacity="0.95"/>`;

  /* The zellij band: a stone coping, deep blue and gold lines, and the row of stars. */
  const bt = L.bandTop;
  const bb = L.bandBot;
  out += `<rect x="0" y="${f(bb - 1)}" width="${f(w)}" height="${f(h - bb + 1)}" fill="url(#andalusPlinth)"/>`;
  out += `<rect x="0" y="${f(bt - 5 * s)}" width="${f(w)}" height="${f(5 * s + 0.5)}" fill="${A.tileWhite}"/>`;
  out += `<rect x="0" y="${f(bt - 1.2 * s)}" width="${f(w)}" height="${f(1.2 * s + 0.5)}" fill="${A.shade}" opacity="0.8"/>`;
  out += `<rect x="0" y="${f(bt)}" width="${f(w)}" height="${f(bb - bt)}" fill="${A.tileWhite}"/>`;
  out += `<path d="M0 ${f(bt)}H${f(w)}v${f(2.6 * s)}H0ZM0 ${f(bb - 2.6 * s)}H${f(w)}v${f(2.6 * s)}H0Z" fill="${A.tileDeep}"/>`;
  out += `<path d="M0 ${f(bt + 3.3 * s)}H${f(w)}v${f(1 * s)}H0ZM0 ${f(bb - 4.3 * s)}H${f(w)}v${f(1 * s)}H0Z" fill="${A.tileGold}"/>`;
  let blue = "";
  let deepStars = "";
  let white = "";
  let gold = "";
  let water = "";
  L.stars.forEach((p, i) => {
    if (i % 2 === (L.n >> 1) % 2) blue += star(p.x, p.y, p.r);
    else deepStars += star(p.x, p.y, p.r);
    white += star(p.x, p.y, p.r * 0.6, Math.PI / 8);
    gold += star(p.x, p.y, p.r * 0.3);
    /* Between the stars: a gold lozenge, and small water blue ones above and below it. */
    const gx = p.x + L.pitch / 2;
    const q = 3.6 * s;
    gold += `M${f(gx)} ${f(p.y - q)}L${f(gx + q)} ${f(p.y)}L${f(gx)} ${f(p.y + q)}L${f(gx - q)} ${f(p.y)}Z`;
    const u = 2.3 * s;
    for (const dy of [-p.r * 0.66, p.r * 0.66]) water += `M${f(gx)} ${f(p.y + dy - u)}L${f(gx + u)} ${f(p.y + dy)}L${f(gx)} ${f(p.y + dy + u)}L${f(gx - u)} ${f(p.y + dy)}Z`;
  });
  out += `<path d="${blue}" fill="${A.tileBlue}"/><path d="${deepStars}" fill="${A.tileDeep}"/><path d="${white}" fill="${A.tileWhite}"/><path d="${water}" fill="${A.water}"/><path d="${gold}" fill="${A.tileGold}"/>`;

  cache.set(key, out);
  return out;
}

/*
  The court as the pass moment draws it. The buttons sit at the foot and the
  surah's name fills the middle, so it stands higher, smaller and with its
  far things fainter: the largest drawing whose roof stays under 60% of the
  height, with more and narrower arches on a short window.
*/
export function passOpts(w: number, h: number): Opts {
  const foot = 148;
  const far = 0.5;
  const tries = [
    { bays: 5, hi: 0.86, lo: 0.74 },
    { bays: 7, hi: 0.8, lo: 0.6 },
    { bays: 9, hi: 0.7, lo: 0.5 },
  ];
  for (const t of tries) {
    for (let k = t.hi; k >= t.lo - 0.001; k -= 0.04) {
      const o = { foot, k: Math.round(k * 100) / 100, bays: t.bays, far };
      if (layout(w, h, o).roofTop >= h * 0.6) return o;
    }
  }
  return { foot, k: 0.5, bays: 9, far };
}

/* How high the fountain may play there (1 is its full height) without reaching the name. */
export function passLift(w: number, h: number): number {
  const L = layout(w, h, passOpts(w, h));
  return Math.max(0.4, Math.min(1, (L.jetY - h * 0.605) / (76 * L.s)));
}
