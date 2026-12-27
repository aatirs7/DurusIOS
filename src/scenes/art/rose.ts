import { SCENE_ART, SCENE_SKY } from "../../theme/tokens";

/*
  The Rose garden's still scenery, as SVG markup for a w by h window. Pure:
  no React, and no colours of its own (SCENE_ART.rose and its sky in
  theme/tokens; the in between shades are mixed from those here).

  A walled garden at golden hour. Back to front: the low sun's glow, pale
  cypresses and far trees beyond the wall, a low warm stone wall with its
  coping, a trellis arch at the right with a rose climbing over it, a back
  row of hazy bushes against the wall and a front row of dense ones, and a
  spray of climber hanging into each top corner. Everything is placed by one
  seeded generator, so the garden is the same every time.

  Kept small, because the phone parses this markup for every mounted tab
  (under 100,000 characters and about 300 nodes at 393 by 852). The garden
  is painted in four patches (the climbers on the wall, the back row, the
  front row, the top sprays), and within a patch everything of one colour is
  one path: all its leaves of a green, all its roses' petals of a ring.
  Paths are written in relative moves with one decimal.
*/
const A = SCENE_ART.rose;
const SKY = SCENE_SKY.rose;

/* A number for an attribute: one decimal. */
const f = (v: number) => String(Math.round(v * 10) / 10);
/* A number inside a path: one decimal, no leading zero. */
function num(v: number, places = 10): string {
  const t = String(Math.round(v * places) / places);
  if (t.startsWith("0.")) return t.slice(1);
  if (t.startsWith("-0.")) return `-${t.slice(2)}`;
  return t;
}
/* Numbers run together the short way: a minus sign is its own separator. */
function run(...vs: number[]): string {
  let out = "";
  for (const v of vs) {
    const t = num(v);
    out += out && t[0] !== "-" ? ` ${t}` : t;
  }
  return out;
}
/* The same in whole numbers, for leaves: there are over a thousand, and half a point is lost in any of them. */
function whole(...vs: number[]): string {
  let out = "";
  for (const v of vs) {
    const t = String(Math.round(v) + 0);
    out += out && t[0] !== "-" ? ` ${t}` : t;
  }
  return out;
}

/* A fixed stream of numbers in 0..1 (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Two token colours mixed, t of the way from a to b. */
function mix(a: string, b: string, t: number): string {
  const ch = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, "0"));
  return `#${out.join("")}`;
}

export type RoseTone = "crimson" | "pink" | "blush";
type Shades = { deep: string; mid: string; light: string; core: string };
const TONE_KEYS: RoseTone[] = ["crimson", "pink", "blush"];
const TONES: Record<RoseTone, Shades> = {
  crimson: { deep: A.roseDeep, mid: A.rose, light: mix(A.rose, A.roseLight, 0.55), core: mix(A.roseDeep, A.leafDeep, 0.25) },
  pink: { deep: mix(A.rose, A.bud, 0.5), mid: mix(A.bud, A.roseLight, 0.55), light: mix(A.roseLight, A.blush, 0.6), core: A.roseDeep },
  blush: { deep: mix(A.bud, A.roseLight, 0.7), mid: mix(A.roseLight, A.blush, 0.75), light: mix(A.blush, A.cream, 0.6), core: A.rose },
};

/* Every tone washed toward the evening air by `haze` (0 near, 1 lost in it). */
function hazed(t: Shades, haze: number): Shades {
  const air = mix(SKY.low, A.gold, 0.25);
  return { deep: mix(t.deep, air, haze), mid: mix(t.mid, air, haze), light: mix(t.light, air, haze), core: mix(t.core, air, haze) };
}

/* A leaf from its stalk at (x, y), L long and W to each side, pointing along a: two plain curves, out and back. */
function leaf(x: number, y: number, L: number, W: number, a: number): string {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  /* Rounded first, so the way back lands exactly on the stalk. */
  const tx = Math.round(dx * L);
  const ty = Math.round(dy * L);
  const mx = dx * L * 0.4;
  const my = dy * L * 0.4;
  const nx = -dy * W * 1.22;
  const ny = dx * W * 1.22;
  return `M${whole(x, y)}q${whole(mx + nx, my + ny, tx, ty)}q${whole(mx - nx - tx, my - ny - ty, -tx, -ty)}z`;
}
const rib = (x: number, y: number, L: number, a: number) => `M${whole(x, y)}l${whole(Math.cos(a) * L * 0.86, Math.sin(a) * L * 0.86)}`;

/*
  An ellipse as one arc: from a point on it nearly all the way
  round to a hair past where it began, then closed. Half the letters of the
  usual two arcs, and there are about a thousand petals.
*/
function oval(cx: number, cy: number, rx: number, ry: number, deg: number): [number, number, string] {
  const d = ((Math.round(deg) % 180) + 180) % 180;
  const c = Math.cos((d * Math.PI) / 180);
  const s = Math.sin((d * Math.PI) / 180);
  /* It starts where the ellipse runs level, so the hair's breadth is a plain .1 across. */
  const t = Math.atan2(ry * c, rx * s);
  const x = Math.round((cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s) * 10) / 10;
  const y = Math.round((cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c) * 10) / 10;
  const on = -rx * Math.sin(t) * c - ry * Math.cos(t) * s > 0;
  return [x, y, `a${run(rx, ry)} ${d} 1 0${on ? " .1" : "-.1"} 0z`];
}
const disc = (cx: number, cy: number, rx: number, ry: number, deg = 0) => {
  const [x, y, arc] = oval(cx, cy, rx, ry, deg);
  return `M${run(x, y)}${arc}`;
};

/* A ring of n petals round (cx, cy): each an oval lying across its spoke, so it wraps the heart. */
function ring(cx: number, cy: number, n: number, d: number, across: number, along: number, rot: number): string {
  let out = "";
  let px = 0;
  let py = 0;
  for (let i = 0; i < n; i++) {
    const deg = rot + (i * 360) / n;
    const a = (deg * Math.PI) / 180;
    const [x, y, arc] = oval(cx + Math.cos(a) * d, cy + Math.sin(a) * d, across, along, deg + 90);
    out += (i ? `m${run(x - px, y - py)}` : `M${run(x, y)}`) + arc;
    px = x;
    py = y;
  }
  return out;
}

type Bloom = { x: number; y: number; r: number; rot: number; tone: RoseTone; kind: "full" | "half" | "bud"; a: number };

const SHEEN = `<radialGradient id="rose-sheen" cx="0.32" cy="0.26" r="0.8"><stop offset="0" stop-color="${A.cream}" stop-opacity="0.46"/><stop offset="0.5" stop-color="${A.cream}" stop-opacity="0.08"/><stop offset="1" stop-color="${A.roseDeep}" stop-opacity="0.2"/></radialGradient>`;

/*
  A set of blooms, painted ring by ring rather than rose by rose: every
  rose of a tone shares one path for its dark ground, one for each ring of
  petals, one for the furled hearts. A rose seen nearly face on is three
  rings of wrapping petals, each paler and tighter than the last; a half
  open one keeps only the inner two, drawn larger; `fine` (the near roses)
  gives the full ones their innermost ring. Each keeps its own small round
  of light, the low sun on its upper left. Buds are a furled teardrop held
  in two sepals on a stalk.
*/
function posy(list: Bloom[], haze: number, green: string, s: number, fine: boolean): string {
  const by = { crimson: ink(), pink: ink(), blush: ink() };
  let shade = "";
  let sheen = "";
  let stalks = "";
  let sepals = "";
  let sum = 0;
  let count = 0;
  let budSum = 0;
  let buds = 0;
  for (const b of [...list].sort((p, q) => p.y - q.y)) {
    const k = by[b.tone];
    if (b.kind === "bud") {
      const r = b.r * 0.42;
      const dx = Math.cos(b.a);
      const dy = Math.sin(b.a);
      stalks += `M${run(b.x, b.y)}l${run(-dx * b.r * 1.1, -dy * b.r * 1.1)}`;
      k.bud += leaf(b.x, b.y, r * 2.1, r * 0.6, b.a);
      k.fold += leaf(b.x + dx * r * 0.3, b.y + dy * r * 0.3, r * 1.8, r * 0.22, b.a + 0.14);
      sepals += leaf(b.x, b.y, r * 1.2, r * 0.3, b.a + 0.5) + leaf(b.x, b.y, r * 1.2, r * 0.3, b.a - 0.5);
      budSum += r;
      buds++;
      continue;
    }
    const half = b.kind === "half";
    const r = half ? b.r * 0.8 : b.r;
    const q = half ? 1.25 : 1;
    /* A little shade under each head sets it into the leaves. */
    shade += disc(b.x + 1.2 * s, b.y + 2.2 * s, r * 1.02, r * 0.96);
    k.ground += disc(b.x, b.y, r * (half ? 0.78 : 0.93), r * (half ? 0.78 : 0.93));
    if (!half) k.outer += ring(b.x, b.y, 5, r * 0.47, r * 0.6, r * 0.45, b.rot);
    k.mid += ring(b.x, b.y, 5, r * 0.27 * q, r * 0.46 * q, r * 0.33 * q, b.rot + 36);
    if (half || fine) k.inner += ring(b.x, b.y, 3, r * 0.12 * q, r * 0.3 * q, r * 0.22 * q, b.rot + 12);
    const h = r * 0.16 * q;
    k.heart += `M${run(b.x - h, b.y + h * 0.2)}a${run(h, h)} 0 1 1 ${run(h * 1.9, h * 0.3)}a${run(h * 0.55, h * 0.55)} 0 1 1 ${run(-h, -h * 0.6)}`;
    sheen += `<circle cx="${Math.round(b.x)}" cy="${Math.round(b.y)}" r="${f(r * (half ? 0.8 : 0.95))}" fill="url(#rose-sheen)"/>`;
    sum += r;
    count++;
  }
  const mean = count ? sum / count : 1;
  let out = shade ? `<path d="${shade}" fill="${mix(A.leafDeep, SKY.low, haze)}" opacity="0.45"/>` : "";
  let late = stalks ? `<path d="${stalks}" stroke="${green}" stroke-width="${f(Math.max(0.9, (buds ? budSum / buds : 1) * 0.2))}" stroke-linecap="round" fill="none"/>` : "";
  for (const key of TONE_KEYS) {
    const k = by[key];
    const t = hazed(TONES[key], haze);
    const line = (w: number, o: number) => `stroke="${t.deep}" stroke-width="${f(mean * w)}" stroke-opacity="${o}"`;
    if (k.ground) out += `<path d="${k.ground}" fill="${t.deep}"/>`;
    if (k.outer) out += `<path d="${k.outer}" fill="${t.mid}" ${line(0.07, 0.5)}/>`;
    if (k.mid) out += `<path d="${k.mid}" fill="${mix(t.mid, t.light, 0.4)}" ${line(0.06, 0.5)}/>`;
    if (k.inner) out += `<path d="${k.inner}" fill="${mix(t.mid, t.light, 0.8)}" ${line(0.06, 0.55)}/>`;
    if (k.heart) out += `<path d="${k.heart}" fill="none" stroke="${t.core}" stroke-width="${f(mean * 0.075)}" stroke-linecap="round" stroke-opacity="0.75"/>`;
    if (k.bud) late += `<path d="${k.bud}" fill="${t.mid}"/><path d="${k.fold}" fill="${t.deep}" opacity="0.6"/>`;
  }
  if (sepals) late += `<path d="${sepals}" fill="${green}"/>`;
  return out + sheen + late;
}
function ink() {
  return { ground: "", outer: "", mid: "", inner: "", heart: "", bud: "", fold: "" };
}

/* Spots kept apart from one another: of a few tries, the one furthest from those already taken. */
function spaced<T extends { x: number; y: number }>(n: number, pick: () => T): T[] {
  const got: T[] = [];
  for (let i = 0; i < n; i++) {
    let best: T | null = null;
    let far = -1;
    for (let c = 0; c < 9; c++) {
      const p = pick();
      let d = 1e9;
      for (const g of got) d = Math.min(d, (g.x - p.x) * (g.x - p.x) + (g.y - p.y) * (g.y - p.y));
      if (d > far) {
        far = d;
        best = p;
      }
    }
    if (best) got.push(best);
  }
  return got;
}

const TONE_ORDER: RoseTone[] = ["crimson", "pink", "blush", "crimson", "pink"];

/* One patch of the garden being gathered: its bodies and canes, its leaves by green, its blooms. */
type Patch = { body: string; cane: string; deep: string; mid: string; light: string; lit: string; ribs: string; blooms: Bloom[] };
const patch = (): Patch => ({ body: "", cane: "", deep: "", mid: "", light: "", lit: "", ribs: "", blooms: [] });

/* A gathered patch as markup: `haze` pales it into the air, `width` is its canes', `fine` gives its roses their innermost ring. */
function paint(p: Patch, s: number, o: { haze: number; width: number; fine: boolean }): string {
  const air = mix(SKY.low, A.gold, 0.2);
  const deep = mix(A.leafDeep, air, o.haze);
  const mid = mix(A.leaf, air, o.haze);
  const light = mix(A.leafLight, air, o.haze);
  const lit = mix(mix(A.leafLight, A.gold, 0.45), air, o.haze);
  const wood = mix(A.stem, air, o.haze);
  return (
    (p.body ? `<path d="${p.body}" fill="${mix(deep, mid, o.haze > 0 ? 0.35 : 0)}"/>` : "") +
    (p.cane ? `<path d="${p.cane}" stroke="${wood}" stroke-width="${f(o.width * s)}" stroke-linecap="round" fill="none"/>` : "") +
    `<path d="${p.deep}" fill="${deep}"/>` +
    `<path d="${p.mid}" fill="${mid}"/>` +
    `<path d="${p.light}" fill="${light}" opacity="0.92"/>` +
    (p.ribs ? `<path d="${p.ribs}" stroke="${deep}" stroke-width="${f(0.55 * s)}" stroke-opacity="0.4" fill="none"/>` : "") +
    `<path d="${p.lit}" fill="${lit}" opacity="0.9"/>` +
    posy(p.blooms, o.haze, wood, s, o.fine)
  );
}

/*
  One rose bush into a patch: a rounded mound standing on `base`, bw wide
  and bh tall. A dark body, then leaves in three depths of green fanning out
  from its foot, the top ones catching the gold, then its roses, with buds
  held up out of the crown. `far` is the hazy back row: its body is paler,
  so its dark leaves show all through it; a near bush needs them only round
  its edge, where they break the outline.
*/
function bush(to: Patch, seed: number, cx: number, base: number, bw: number, bh: number, s: number, o: { far: boolean; roses: number; tone: number; floor: number; leaf: number; hidden?: Hidden }): void {
  const r = seeded(seed);

  /* The body, with a lumpy crown. */
  const n = 13;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const th = Math.PI - (i / n) * Math.PI;
    const k = 0.86 + r() * 0.16;
    pts.push([cx + Math.cos(th) * (bw / 2) * k, base - Math.sin(th) * bh * k]);
  }
  let body = `M${run(cx - bw / 2, base + 4)}L${run(pts[0][0], pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) body += `Q${run(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)}`;
  to.body += `${body}L${run(pts[n][0], pts[n][1])}L${run(cx + bw / 2, base + 4)}Z`;

  /* A point in the mound: `reach` past 1 lets leaves break the outline. */
  const within = (reach: number, lift = 0) => {
    const th = r() * Math.PI;
    const rr = Math.sqrt(lift + r() * (1 - lift)) * reach;
    return { x: cx + Math.cos(th) * (bw / 2) * rr, y: base - Math.sin(th) * bh * rr, th, rr };
  };
  const fan = (x: number, y: number) => Math.atan2(y - (base + bh * 0.25), x - cx);
  const L = o.leaf * s;
  const area = (bw * bh) / (L * L);
  const put = (count: number, reach: number, lift: number, size: number, add: (d: string, rb: string, gold: boolean) => void) => {
    for (let i = 0; i < count; i++) {
      const p = within(reach, lift);
      if (p.y > o.floor) continue;
      const a = fan(p.x, p.y) + (r() - 0.5) * 2.0;
      const len = L * size * (0.75 + r() * 0.5);
      const wide = len * (0.3 + r() * 0.08);
      /* The crown takes the gold. */
      const gold = r() < 0.6 && p.rr > 0.82;
      if (o.hidden?.(p.x, p.y, len)) continue;
      add(leaf(p.x, p.y, len, wide, a), rib(p.x, p.y, len, a), gold);
    }
  };
  put(Math.round(area * (o.far ? 0.34 : 0.17)), 1.06, o.far ? 0.1 : 0.66, 1.15, (d) => (to.deep += d));
  put(Math.round(area * (o.far ? 0.42 : 0.5)), 1.03, 0, o.far ? 1.06 : 1.1, (d) => (to.mid += d));
  put(Math.round(area * (o.far ? 0.27 : 0.31)), 1.02, 0.12, 0.96, (d, rb, gold) => {
    /* A midrib on the near bushes only: in the far row it is lost in the haze. */
    if (gold) to.lit += d;
    else {
      to.light += d;
      if (!o.far) to.ribs += rb;
    }
  });

  /* Roses through the mound, larger low and in front; buds and half open ones up at the crown. */
  const heads = spaced(o.roses, () => {
    let p = within(0.9, 0.05);
    for (let i = 0; i < 6 && p.y > o.floor - 22 * s; i++) p = within(0.9, 0.05);
    return p;
  }).filter((p) => p.y < o.floor - 6 * s);
  heads.forEach((p, i) => {
    const crown = p.rr > 0.74 && Math.sin(p.th) > 0.5;
    const kind: Bloom["kind"] = crown ? (i % 2 ? "bud" : "half") : i % 5 === 4 ? "half" : "full";
    const tone = TONE_ORDER[(i + o.tone + (r() < 0.25 ? 1 : 0)) % TONE_ORDER.length];
    const size = (7.4 + r() * 4.2 + (1 - p.rr) * 2.6) * s * (o.leaf / 15);
    const turn = r() * 72;
    const lean = (r() - 0.5) * 0.5;
    if (o.hidden?.(p.x, p.y, size * 1.3)) return;
    to.blooms.push({ x: p.x, y: crown && kind === "bud" ? p.y - 4 * s : p.y, r: size, rot: turn, tone, kind, a: fan(p.x, p.y) + lean });
  });
  /* A few buds standing clear of the crown. */
  const up = Math.max(2, Math.round(o.roses / 4));
  for (let i = 0; i < up; i++) {
    const th = Math.PI * (0.22 + 0.56 * ((i + r() * 0.7) / up));
    const k = 1.02 + r() * 0.08;
    const x = cx + Math.cos(th) * (bw / 2) * k;
    const y = base - Math.sin(th) * bh * k;
    if (y > o.floor) continue;
    to.blooms.push({ x, y, r: (6 + r() * 2) * s * (o.leaf / 15), rot: 0, tone: TONE_ORDER[(i + o.tone) % TONE_ORDER.length], kind: "bud", a: -Math.PI / 2 + (Math.PI / 2 - th) * 0.7 + (r() - 0.5) * 0.3 });
  }
}

/* Whether a thing at (x, y) reaching m around itself is wholly behind something nearer, and so need not be drawn. */
type Hidden = (x: number, y: number, m: number) => boolean;

/* A point and heading along a cubic. */
function along(p: number[], t: number): { x: number; y: number; a: number } {
  const u = 1 - t;
  const x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6];
  const y = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7];
  const dx = 3 * u * u * (p[2] - p[0]) + 6 * u * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]);
  const dy = 3 * u * u * (p[3] - p[1]) + 6 * u * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]);
  return { x, y, a: Math.atan2(dy, dx) };
}

/*
  A length of climbing rose along a cubic cane, into a patch: leaves to both
  sides, with roses and buds on short stalks. `droop` turns the leaves
  toward the ground, for a spray hanging from above.
*/
function climber(to: Patch, seed: number, cane: number[], s: number, o: { leaves: number; spread: number; roses: number; tone: number; droop: number; leaf: number; hidden?: Hidden }): void {
  const r = seeded(seed);
  const L = o.leaf * s;
  for (let i = 0; i < o.leaves; i++) {
    const t = Math.pow(r(), 0.85);
    const p = along(cane, t);
    const side = r() < 0.5 ? -1 : 1;
    const off = r() * o.spread * s * (1 - t * 0.35);
    const x = p.x - Math.sin(p.a) * off * side;
    const y = p.y + Math.cos(p.a) * off * side + o.droop * off * 0.5;
    const out = p.a + side * (0.5 + r() * 1.0);
    const a = out + (Math.PI / 2 - out) * o.droop * 0.5 * r();
    const len = L * (0.78 + r() * 0.55) * (1 - t * 0.2);
    const d = leaf(x, y, len, len * (0.3 + r() * 0.08), a);
    const k = r();
    if (o.hidden?.(x, y, len)) continue;
    if (k < 0.34) to.deep += d;
    else if (k < 0.72) to.mid += d;
    else if (k < 0.9) {
      to.light += d;
      to.ribs += rib(x, y, len, a);
    } else to.lit += d;
  }
  for (let i = 0; i < o.roses; i++) {
    const t = 0.12 + ((i + 0.3 + r() * 0.4) / o.roses) * 0.84;
    const p = along(cane, t);
    const side = i % 2 ? -1 : 1;
    const off = (0.25 + r() * 0.5) * o.spread * s;
    const x = p.x - Math.sin(p.a) * off * side;
    const y = p.y + Math.cos(p.a) * off * side + o.droop * off * 0.4;
    const last = i === o.roses - 1;
    const kind: Bloom["kind"] = last || i % 4 === 3 ? "bud" : i % 3 === 1 ? "half" : "full";
    const size = (6.4 + r() * 3) * s * (o.leaf / 14);
    const turn = r() * 72;
    if (o.hidden?.(x, y, size * 1.3)) continue;
    to.blooms.push({ x, y, r: size, rot: turn, tone: TONE_ORDER[(i + o.tone) % TONE_ORDER.length], kind, a: last ? p.a + o.droop * 0.5 : p.a + side * 0.9 });
  }
  to.cane += `M${run(cane[0], cane[1])}C${run(cane[2], cane[3], cane[4], cane[5], cane[6], cane[7])}`;
}

/* The gradients every piece of this look's markup may use. */
function defs(w: number, h: number): string {
  const sun = mix(A.gold, A.cream, 0.35);
  return (
    `<defs>` +
    SHEEN +
    `<radialGradient id="rose-sun" gradientUnits="userSpaceOnUse" cx="${f(w * 0.3)}" cy="${f(h * 0.76)}" r="${f(Math.max(w, h * 0.5) * 0.9)}"><stop offset="0" stop-color="${sun}" stop-opacity="0.85"/><stop offset="0.35" stop-color="${A.gold}" stop-opacity="0.36"/><stop offset="1" stop-color="${A.gold}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="rose-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.wall}"/><stop offset="0.12" stop-color="${mix(A.wall, A.wallShade, 0.7)}"/><stop offset="1" stop-color="${A.wallShade}"/></linearGradient>` +
    `<linearGradient id="rose-wall-light" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${A.gold}" stop-opacity="0.3"/><stop offset="0.6" stop-color="${A.gold}" stop-opacity="0.04"/><stop offset="1" stop-color="${A.wallShade}" stop-opacity="0.25"/></linearGradient>` +
    `<linearGradient id="rose-air" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY.low}" stop-opacity="0"/><stop offset="0.3" stop-color="${A.gold}" stop-opacity="0.12"/><stop offset="1" stop-color="${A.gold}" stop-opacity="0.05"/></linearGradient>` +
    `<linearGradient id="rose-foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A.leafDeep}" stop-opacity="0"/><stop offset="1" stop-color="${A.leafDeep}" stop-opacity="0.34"/></linearGradient>` +
    `</defs>`
  );
}

/* The trees beyond the wall: slim cypresses and soft round crowns, nearly lost in the light. */
function beyond(w: number, h: number, s: number, top: number): string {
  const r = seeded(41);
  const far = mix(A.leaf, mix(SKY.mid, A.gold, 0.3), 0.74);
  const farther = mix(A.leaf, mix(SKY.mid, A.gold, 0.3), 0.84);
  let round = "";
  let tall = "";
  for (let i = 0; i < 9; i++) {
    const x = (i / 8) * w + (r() - 0.5) * 30 * s;
    const rx = (34 + r() * 30) * s;
    const ry = (20 + r() * 20) * s;
    round += disc(x, top + 4 * s - ry * 0.35, rx, ry);
  }
  /* Cypresses keep to the sides, where they frame the garden and leave the middle to the sky. */
  for (const [fx, tallness, wide] of [[0.05, 0.118, 9], [0.135, 0.085, 7.5], [0.9, 0.1, 8.5], [0.975, 0.07, 7]] as const) {
    const x = fx * w;
    const y0 = top + 6 * s;
    const y1 = top - tallness * h;
    const ww = wide * s;
    tall += `M${run(x - ww, y0)}C${run(x - ww * 1.15, y0 - (y0 - y1) * 0.5, x - ww * 0.3, y1 + 10 * s, x, y1)}C${run(x + ww * 0.3, y1 + 10 * s, x + ww * 1.15, y0 - (y0 - y1) * 0.5, x + ww, y0)}Z`;
  }
  return `<path d="${round}" fill="${farther}" opacity="0.8"/><path d="${tall}" fill="${far}" opacity="0.85"/>`;
}

/* The low stone wall: its face in courses, a coping along the top, the low sun across it from the left. */
function wall(w: number, h: number, s: number, top: number): string {
  const r = seeded(7);
  const cope = 7 * s;
  const course = 15 * s;
  let joints = "";
  let row = 0;
  /* Only the courses that can show above the bushes: the rest of the face is behind them. */
  for (let y = top + cope + course; y < top + cope + course * 5.5; y += course, row++) {
    joints += `M0 ${num(y)}H${num(w)}`;
    for (let x = (row % 2 ? 0.5 : 0) * 34 * s + r() * 8 * s; x < w; x += (30 + r() * 12) * s) joints += `M${run(x, y - course)}v${num(course)}`;
  }
  return (
    `<rect x="0" y="${f(top + cope * 0.6)}" width="${f(w)}" height="${f(h - top)}" fill="url(#rose-wall)"/>` +
    `<path d="${joints}" stroke="${A.wallShade}" stroke-width="${f(0.8 * s)}" stroke-opacity="0.5" fill="none"/>` +
    `<rect x="0" y="${f(top + cope * 0.6)}" width="${f(w)}" height="${f(h - top)}" fill="url(#rose-wall-light)"/>` +
    `<rect x="0" y="${f(top + cope)}" width="${f(w)}" height="${f(3.2 * s)}" fill="${A.wallShade}" opacity="0.55"/>` +
    `<rect x="-4" y="${f(top)}" width="${f(w + 8)}" height="${f(cope)}" rx="${f(2.4 * s)}" fill="${A.wallLight}"/>` +
    `<rect x="-4" y="${f(top)}" width="${f(w + 8)}" height="${f(1.6 * s)}" rx="${f(0.8 * s)}" fill="${A.cream}" opacity="0.9"/>`
  );
}

/* The trellis arch at the right: two slim posts and a round head, in pairs of laths with a lattice between. */
function arch(x0: number, x1: number, foot: number, spring: number, s: number): string {
  const wood = mix(A.trellis, SKY.low, 0.22);
  const gap = 7 * s;
  const cx = (x0 + x1) / 2;
  const R = (x1 - x0) / 2;
  const hoop = (k: number) => `M${run(x0 + k, foot)}V${num(spring)}A${run(R - k, R - k)} 0 0 1 ${run(x1 - k, spring)}V${num(foot)}`;
  let lattice = "";
  for (let y = foot - 4 * s; y > spring; y -= gap * 1.5) {
    lattice += `M${run(x0, y)}l${run(gap, -gap)}m0 ${num(gap)}l${run(-gap, -gap)}`;
    lattice += `M${run(x1, y)}l${run(-gap, -gap)}m0 ${num(gap)}l${run(gap, -gap)}`;
  }
  for (let d = 180; d <= 360; d += 15) {
    const a = (d * Math.PI) / 180;
    lattice += `M${run(cx + Math.cos(a) * R, spring + Math.sin(a) * R)}l${run(-Math.cos(a) * gap, -Math.sin(a) * gap)}`;
  }
  return (
    `<path d="${lattice}" stroke="${wood}" stroke-width="${f(0.9 * s)}" stroke-opacity="0.75" fill="none"/>` +
    `<path d="${hoop(0)}${hoop(gap)}" stroke="${wood}" stroke-width="${f(2 * s)}" stroke-linecap="round" fill="none"/>`
  );
}

/* A rose petal in a 20 by 20 box centred on 0,0: broad and notched at the lip, narrow at the claw. */
export const PETAL_D = "M0 9C-3.4 7.6-7.4 3-7 -2.4C-6.7 -6.2-3.6 -8.6-0.6 -7.4C0 -7.1 0.3 -7.3 0.9 -7.6C3.9 -8.8 7 -5.8 7 -2C7 3.2 3.2 7.6 0 9Z";
/* The fold down a petal's cup, drawn a shade deeper. */
export const PETAL_FOLD = "M0 8.2C-1.6 4.2-1.4 -2.2 0.2 -7.2C1.6 -2.4 1.4 4.4 0 8.2Z";

/* The whole garden. Drawn once a window size and kept: every tab's ground and the celebration ask for the same one. */
const drawn = new Map<string, string>();
export function scenery(w: number, h: number): string {
  const key = `${w}x${h}`;
  const had = drawn.get(key);
  if (had !== undefined) return had;
  const made = garden(w, h);
  drawn.set(key, made);
  return made;
}

function garden(w: number, h: number): string {
  /* Sizes follow the width, and never outgrow a short window. */
  const s = Math.max(0.7, Math.min(w / 393, h / 760, 1.25));
  const top = h * 0.738;
  /* A short window loses most of the garden under the tab bar (84pt), so there it stands a little higher. */
  const lift = Math.max(0, 84 - h * 0.1);
  const floor = h - 66 + lift;
  const parts: string[] = [defs(w, h)];

  /* The light, the far trees, the wall. */
  parts.push(`<rect x="0" y="${f(h * 0.42)}" width="${f(w)}" height="${f(h * 0.58)}" fill="url(#rose-sun)"/>`);
  parts.push(`<g transform="translate(0 ${f(-lift)})">`);
  /* The cypresses give back what the lift raised them, so their tips stay under the name's band too. */
  parts.push(beyond(w, h - lift / 0.118, s, top));
  parts.push(wall(w, h + lift, s, top));

  /* The arch stands against the wall at the right, half off the edge, its climber over it. */
  const ax0 = w * 0.795;
  const ax1 = w * 1.06;
  const R = (ax1 - ax0) / 2;
  /* Its crown, leaves and all, stays under 60% of the height: the name sits above that in the celebration. */
  const spring = Math.max(h * 0.662 + lift * 0.8, h * 0.607 + lift + R * 1.16 + 15 * s);
  parts.push(arch(ax0, ax1, h + lift, spring, s));

  /* The front row stands before everything else here, so whatever falls wholly inside one of its bodies is left out. */
  const row = [
    { x: 0.04, wd: 0.5, ht: 0.215, tone: 0, roses: 13 },
    { x: 0.37, wd: 0.42, ht: 0.17, tone: 1, roses: 12 },
    { x: 0.67, wd: 0.42, ht: 0.185, tone: 2, roses: 12 },
    { x: 0.99, wd: 0.4, ht: 0.21, tone: 0, roses: 10 },
  ];
  const foot = h * 0.975;
  const hidden: Hidden = (x, y, m) => {
    if (y > foot) return true;
    for (const b of row) {
      /* Inside the body's least reach (its crown is lumpy: a little under 0.86 of the full mound at its lowest). */
      const rx = (b.wd * w * 0.84) / 2 - m;
      const ry = b.ht * h * 0.84 - m;
      if (rx <= 0 || ry <= 0) continue;
      const u = (x - b.x * w) / rx;
      const v = (foot - y) / ry;
      if (u * u + v * v < 1) return true;
    }
    return false;
  };
  const trained = patch();
  climber(trained, 11, [ax0 + 3 * s, h * 0.9, ax0 - 9 * s, h * 0.78, ax0 - 2 * s, spring - R * 0.9, ax0 + R * 0.9, spring - R * 1.02], s, { leaves: 104, spread: 13, roses: 8, tone: 1, droop: 0.2, leaf: 12.5, hidden });
  climber(trained, 12, [ax0 + R * 0.5, spring - R * 0.9, ax0 + R, spring - R * 1.16, ax1 - R * 0.4, spring - R * 0.9, ax1, spring - R * 0.3], s, { leaves: 48, spread: 11, roses: 4, tone: 2, droop: 0.3, leaf: 12.5 });
  /* And one trained up over the wall at the left, reaching along the coping. */
  climber(trained, 13, [-6 * s, h * 0.86, w * 0.02, h * 0.73, w * 0.1, h * 0.706, w * 0.3, h * 0.724], s, { leaves: 84, spread: 13, roses: 6, tone: 0, droop: 0.35, leaf: 12, hidden });
  parts.push(paint(trained, s, { haze: 0.14, width: 2, fine: true }));

  /* The back row of bushes, against the wall and a little lost in the light. */
  const back = patch();
  [
    { x: 0.22, wd: 0.36, ht: 0.185, tone: 2 },
    { x: 0.53, wd: 0.36, ht: 0.165, tone: 0 },
    { x: 0.8, wd: 0.3, ht: 0.18, tone: 1 },
  ].forEach((b, i) => bush(back, 100 + i, b.x * w, h * 0.9, b.wd * w, b.ht * h, s, { far: true, roses: 10, tone: b.tone, floor, leaf: 12.5, hidden }));
  parts.push(paint(back, s, { haze: 0.2, width: 2, fine: false }));
  parts.push(`<rect x="0" y="${f(h * 0.7)}" width="${f(w)}" height="${f(h * 0.3)}" fill="url(#rose-air)"/>`);

  /* The front row: dense, dark at the foot, full of roses. */
  const front = patch();
  row.forEach((b, i) => bush(front, 200 + i, b.x * w, foot, b.wd * w, b.ht * h, s, { far: false, roses: b.roses, tone: b.tone, floor, leaf: 15 }));
  parts.push(paint(front, s, { haze: 0, width: 2, fine: true }));
  parts.push(`<rect x="0" y="${f(h * 0.97)}" width="${f(w)}" height="${f(h * 0.03 + lift)}" fill="${A.leafDeep}"/>`);
  parts.push(`<rect x="0" y="${f(h * 0.86)}" width="${f(w)}" height="${f(h * 0.14 + lift)}" fill="url(#rose-foot)"/>`);
  parts.push(`</g>`);

  /* A spray of the climber hanging into each top corner, pale enough to read the clock over. */
  const sprays = patch();
  climber(sprays, 21, [-10 * s, h * 0.012, w * 0.1, h * 0.03, w * 0.2, h * 0.035, w * 0.31, h * 0.082], s, { leaves: 58, spread: 12, roses: 4, tone: 1, droop: 0.9, leaf: 12 });
  climber(sprays, 22, [-8 * s, h * 0.05, w * 0.01, h * 0.075, w * 0.04, h * 0.1, w * 0.075, h * 0.132], s, { leaves: 25, spread: 9, roses: 2, tone: 0, droop: 0.8, leaf: 11 });
  climber(sprays, 23, [w + 10 * s, h * 0.008, w * 0.93, h * 0.022, w * 0.84, h * 0.03, w * 0.74, h * 0.064], s, { leaves: 48, spread: 12, roses: 3, tone: 2, droop: 0.9, leaf: 12 });
  climber(sprays, 24, [w + 8 * s, h * 0.04, w * 0.99, h * 0.07, w * 0.965, h * 0.1, w * 0.93, h * 0.125], s, { leaves: 22, spread: 9, roses: 2, tone: 1, droop: 0.8, leaf: 11 });
  parts.push(paint(sprays, s, { haze: 0.34, width: 1.7, fine: false }));

  return parts.join("");
}

/* Where the celebration's roses open: by the foot and in the top corners, clear of the name in the middle. */
export function bloomSpots(w: number, h: number): { x: number; y: number; r: number; tone: RoseTone; rot: number }[] {
  const s = Math.max(0.7, Math.min(w / 393, h / 760, 1.25));
  return [
    { x: w * 0.13, y: h * 0.775, r: 25 * s, tone: "crimson", rot: 10 },
    { x: w * 0.36, y: h * 0.842, r: 19 * s, tone: "blush", rot: 40 },
    { x: w * 0.63, y: h * 0.826, r: 22 * s, tone: "pink", rot: 22 },
    { x: w * 0.87, y: h * 0.768, r: 26 * s, tone: "crimson", rot: 55 },
    { x: w * 0.12, y: h * 0.062, r: 20 * s, tone: "pink", rot: 30 },
    { x: w * 0.89, y: h * 0.055, r: 19 * s, tone: "blush", rot: 5 },
  ];
}

/* One full rose and two leaves behind it, in a box 2.6r square: the celebration's bloom, and the preview of it. */
export function bloom(r: number, tone: RoseTone, rot: number): string {
  const c = r * 1.3;
  const a0 = ((rot * 2.4 + 200) * Math.PI) / 180;
  const leaves = [a0, a0 + 2.3]
    .map((a, i) => {
      const x = c + Math.cos(a) * r * 0.5;
      const y = c + Math.sin(a) * r * 0.5;
      return `<path d="${leaf(x, y, r * 0.8, r * 0.21, a)}" fill="${i ? A.leaf : A.leafDeep}"/><path d="${rib(x, y, r * 0.8, a)}" stroke="${A.leafDeep}" stroke-opacity="0.5" stroke-width="${f(r * 0.03)}" fill="none"/>`;
    })
    .join("");
  return `<defs>${SHEEN}</defs>` + leaves + posy([{ x: c, y: c, r, rot, tone, kind: "full", a: 0 }], 0, A.stem, r / 20, true);
}

/* The colours the falling petals come in. */
export const PETAL_TONES: { fill: string; fold: string }[] = [
  { fill: A.petal, fold: A.bud },
  { fill: A.blush, fold: A.roseLight },
  { fill: A.roseLight, fold: A.bud },
  { fill: mix(A.rose, A.bud, 0.6), fold: A.roseDeep },
  { fill: A.cream, fold: A.blush },
];

/* Rose bushes wherever they are wanted, back to front, for the gift's garden (src/gift/art/garden). */
export function hedge(list: readonly { x: number; foot: number; w: number; h: number; roses: number; tone: number }[], s: number, haze: number): string {
  const all = patch();
  list.forEach((b, i) => bush(all, 400 + i + Math.round(b.x), b.x, b.foot, b.w, b.h, s, { far: haze > 0.3, roses: b.roses, tone: b.tone, floor: b.foot, leaf: 13 }));
  return `<defs>${SHEEN}</defs>${paint(all, s, { haze, width: 2, fine: haze < 0.3 })}`;
}
