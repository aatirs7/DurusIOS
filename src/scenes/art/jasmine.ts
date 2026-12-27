import { SCENE_ART } from "../../theme/tokens";

/*
  Damascus jasmine: a courtyard house in Damascus in the late golden
  afternoon, as SVG markup for a w by h window. Pure: no React, no colors of
  its own (SCENE_ART.jasmine in theme/tokens).

  Back to front: a honey light low in the top left corner and faint rays
  from it, the courtyard's far wall in ablaq (courses of cream stone and dark
  basalt) under a plain cornice, the great liwan in it (one tall pointed arch
  of alternating voussoirs, the hall behind it in warm shade, a divan and a
  copper lantern), a latticed window to each side, jasmine climbing the wall
  and spilling over the cornice, a lemon tree in a stone planter on the left,
  the paving with long soft shadows, and the octagonal basin low in front
  with its small jet. Jasmine hangs softly in both top corners. Everything
  but the corner sprays keeps below about 62% of the height.
*/
const C = SCENE_ART.jasmine;

const n = (v: number): string => String(Math.round((Number.isFinite(v) ? v : 0) * 10) / 10);
/* A fixed scatter: the same spots every time. */
const rnd = (i: number, seed = 0): number => {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* Where things stand. `u` is a hundredth of the width; the wall rises from `fy` (the floor line) to `top`. */
export function layout(w: number, h: number) {
  const u = w / 100;
  const R = Math.min(19 * u, h * 0.076);
  const fy = Math.min(h * 0.835, h - 84 - R * 0.7);
  const top = Math.max(h * 0.635, fy - 56 * u);
  const H = fy - top;
  const corn = H * 0.1;
  const a = Math.min(21 * u, (H - corn * 1.25) / 2.48);
  const t = a * 0.24;
  const d = a * 0.3;
  const r = a + d;
  const spring = fy - a * 0.95;
  const apex = spring - Math.sqrt(r * r - d * d);
  const cx = w / 2;
  const by = fy + R * 0.38 + 4;
  return { u, R, fy, top, H, corn, a, t, d, r, spring, apex, cx, bx: cx, by };
}

type L = ReturnType<typeof layout>;

/* A point on the liwan's arch, s from 0 (left foot) to 1 (right foot), `off` beyond the inner curve. */
function archAt(L: L, s: number, off: number): [number, number] {
  const { cx, d, r, spring } = L;
  const pa = Math.acos(-d / r);
  const R = r + off;
  if (s <= 0.5) {
    const f = Math.PI - (Math.PI - pa) * (s / 0.5);
    return [cx + d + R * Math.cos(f), spring - R * Math.sin(f)];
  }
  const g = Math.PI - pa - (Math.PI - pa) * ((s - 0.5) / 0.5);
  return [cx - d + R * Math.cos(g), spring - R * Math.sin(g)];
}

/* The pointed opening itself, from the floor up and back down. */
function opening(L: L, off = 0, foot = L.fy): string {
  const { cx, a, r, spring } = L;
  const [ax, ay] = archAt(L, 0.5, off);
  const R = r + off;
  return `M${n(cx - a - off)} ${n(foot)}V${n(spring)}A${n(R)} ${n(R)} 0 0 1 ${n(ax)} ${n(ay)}A${n(R)} ${n(R)} 0 0 1 ${n(cx + a + off)} ${n(spring)}V${n(foot)}Z`;
}

/* A round dot as path data, so many can share one path. */
const dot = (x: number, y: number, r: number): string => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0`;

/* One leaf as path data: a pointed oval from its base along `ang`. */
function leafD(x: number, y: number, len: number, ang: number, wid = 0.36): string {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const tx = c * len;
  const ty = s * len;
  const mx = c * len * 0.45;
  const my = s * len * 0.45;
  const px = -s * len * wid;
  const py = c * len * wid;
  /* Relative steps after the first point keep the numbers short. */
  return `M${n(x)} ${n(y)}q${n(mx + px)} ${n(my + py)} ${n(tx)} ${n(ty)}q${n(mx - px - tx)} ${n(my - py - ty)} ${n(-tx)} ${n(-ty)}`;
}

/* A jasmine flower as path data: five slender petals. Exported for the moving blossoms' shape. */
export function flowerPath(x: number, y: number, r: number, rot: number): string {
  let d = `M${n(x)} ${n(y)}`;
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * Math.PI * 2) / 5;
    const tx = Math.cos(a) * r;
    const ty = Math.sin(a) * r;
    d += `q${n(Math.cos(a - 0.42) * r * 0.8)} ${n(Math.sin(a - 0.42) * r * 0.8)} ${n(tx)} ${n(ty)}q${n(Math.cos(a + 0.42) * r * 0.8 - tx)} ${n(Math.sin(a + 0.42) * r * 0.8 - ty)} ${n(-tx)} ${n(-ty)}`;
  }
  return d;
}

/* A cheaper flower for the still drawing: a five pointed star with soft joins, which is how jasmine reads from a little way off. */
function starD(x: number, y: number, r: number, rot: number): string {
  let d = "";
  let px = 0;
  let py = 0;
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.36 : r;
    const qx = Math.cos(a) * rr;
    const qy = Math.sin(a) * rr;
    d += i ? `l${n(qx - px)} ${n(qy - py)}` : `M${n(x + qx)} ${n(y + qy)}`;
    px = qx;
    py = qy;
  }
  return d + "z";
}

/*
  A pen gathers one layer of foliage and flowers, so a thousand leaves are a
  handful of paths: the deep leaves, then the mid, then the lit, then buds,
  flowers and their eyes on top.
*/
class Pen {
  deep = "";
  mid = "";
  lit = "";
  buds = "";
  petals = "";
  eyes = "";
  stems = "";
  eye = 0;
  leaf(x: number, y: number, len: number, ang: number, tone: number, wid = 0.36) {
    const d = leafD(x, y, len, ang, wid);
    if (tone < 0.38) this.deep += d;
    else if (tone < 0.74) this.mid += d;
    else this.lit += d;
  }
  flower(x: number, y: number, r: number, rot: number) {
    this.petals += starD(x, y, r, rot);
    this.eyes += `M${n(x - r * 0.06)} ${n(y)}h${n(r * 0.12)}`;
    this.eye = Math.max(this.eye, r);
  }
  bud(x: number, y: number, r: number, ang: number) {
    this.buds += leafD(x, y, r * 1.9, ang, 0.32);
  }
  ink(sw: number): string {
    const p = (d: string, fill: string) => (d ? `<path d="${d}" fill="${fill}"/>` : "");
    return (
      (this.stems ? `<path d="${this.stems}" fill="none" stroke="${C.stem}" stroke-width="${n(sw)}" stroke-linecap="round"/>` : "") +
      p(this.deep, C.leafDeep) +
      p(this.mid, C.leaf) +
      p(this.lit, C.leafLight) +
      p(this.buds, C.blush) +
      (this.petals ? `<path d="${this.petals}" fill="${C.blossom}" stroke="${C.blush}" stroke-width="${n(Math.max(0.4, sw * 0.55))}" stroke-linejoin="round"/>` : "") +
      (this.eyes ? `<path d="${this.eyes}" stroke="${C.heart}" stroke-width="${n(this.eye * 0.3)}" stroke-linecap="round"/>` : "")
    );
  }
}

/*
  A jasmine spray: a stem walked from (x, y) along `ang`, bending by `bend`
  each step (positive turns it clockwise), leaves in pairs along it and
  clusters of flowers at its nodes and tip. `lit` biases its leaves toward
  the sun's side.
*/
function spray(P: Pen, x: number, y: number, len: number, ang: number, bend: number, s: number, seed: number, bloom = 0.5, lit = 0): void {
  const steps = 8;
  const pts: [number, number][] = [[x, y]];
  let a = ang;
  let px = x;
  let py = y;
  for (let i = 1; i <= steps; i++) {
    a += bend + (rnd(i, seed) - 0.5) * 0.3;
    px += Math.cos(a) * (len / steps);
    py += Math.sin(a) * (len / steps);
    pts.push([px, py]);
  }
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) d += `Q${n(pts[i][0])} ${n(pts[i][1])} ${n((pts[i][0] + pts[i + 1][0]) / 2)} ${n((pts[i][1] + pts[i + 1][1]) / 2)}`;
  P.stems += d + `L${n(px)} ${n(py)}`;
  for (let i = 1; i < pts.length; i++) {
    const [qx, qy] = pts[i];
    const [ox, oy] = pts[i - 1];
    const dir = Math.atan2(qy - oy, qx - ox);
    const sz = s * (1.1 - (i / pts.length) * 0.4);
    for (const side of [-1, 1]) {
      const la = dir + side * (0.7 + rnd(i * side, seed + 3) * 0.45);
      P.leaf(qx, qy, sz * (0.8 + rnd(i, seed + side) * 0.4), la, Math.min(0.99, rnd(i * 3 + side, seed + 7) + lit));
    }
    const alt = i % 2 ? 1 : -1;
    P.leaf((qx + ox) / 2, (qy + oy) / 2, sz * (0.7 + rnd(i, seed + 1) * 0.4), dir + alt * 0.9, Math.min(0.99, rnd(i * 5, seed + 8) + lit));
    if (rnd(i, seed + 11) < bloom || i === pts.length - 1) {
      const k = 1 + Math.floor(rnd(i, seed + 13) * 2.6);
      for (let j = 0; j < k; j++) {
        const fa = dir + (rnd(i * 7 + j, seed + 17) - 0.5) * 3;
        const fx = qx + Math.cos(fa) * s * 0.7;
        const fy = qy + Math.sin(fa) * s * 0.7;
        if (rnd(i + j, seed + 19) > 0.78) P.bud(fx, fy, s * 0.24, fa);
        else P.flower(fx, fy, s * (0.46 + rnd(j, seed + i) * 0.14), rnd(j + i, seed + 23) * 6.28);
      }
    }
  }
}

/* A loose mass of jasmine along a line, as over the cornice: leaves heaped, flowers on top. */
function mass(P: Pen, x0: number, x1: number, y: number, thick: number, s: number, seed: number, count: number, bloom = 0.38): void {
  for (let i = 0; i < count; i++) {
    const x = x0 + (x1 - x0) * rnd(i, seed);
    const v = rnd(i, seed + 1);
    const yy = y - thick * 0.5 + thick * v;
    P.leaf(x, yy, s * (0.8 + rnd(i, seed + 3) * 0.5), rnd(i, seed + 4) * 6.28, Math.min(0.99, rnd(i, seed + 5) * 0.8 + (1 - v) * 0.35));
    if (rnd(i, seed + 6) < bloom) P.flower(x + s * 0.2, yy - s * 0.3, s * (0.46 + rnd(i, seed + 7) * 0.14), rnd(i, seed + 8) * 6.28);
  }
}

/* The far wall: ablaq courses, the cornice, the liwan, the windows. */
function wall(w: number, L: L): string {
  const { top, fy, H, corn, cx, a, t, apex, spring } = L;
  let out = `<rect x="0" y="${n(top)}" width="${n(w)}" height="${n(H)}" fill="${C.cream}"/>`;
  /* Courses: cream and basalt by turns, the basalt a little thinner, a pale joint along each, and a few head joints in the cream. */
  const c = (H - corn) / 9.5;
  const bk = c * 0.5;
  let dark = "";
  let lines = "";
  let joints = "";
  for (let y = top + corn + c * 0.8, k = 0; y < fy - 1; y += bk + c, k++) {
    const bh = Math.min(bk, fy - y);
    dark += `M0 ${n(y)}h${n(w)}v${n(bh)}h${n(-w)}z`;
    lines += `M0 ${n(y + bh - 0.3)}h${n(w)}`;
    for (let i = 0; i < 6; i++) joints += `M${n(((rnd(i + k * 7, 43) + i) / 6) * w)} ${n(y + bh)}v${n(Math.min(c, fy - y - bh))}`;
  }
  out += `<path d="${dark}" fill="${C.basalt}"/><path d="${lines}" stroke="${C.creamLit}" stroke-width="0.6" opacity="0.5"/><path d="${joints}" stroke="${C.shade}" stroke-width="0.7" opacity="0.5"/>`;
  /* The cornice: a pale band on a dark line, with a row of small dentils. */
  out += `<rect x="0" y="${n(top)}" width="${n(w)}" height="${n(corn)}" fill="${C.creamLit}"/>`;
  out += `<rect x="0" y="${n(top + corn * 0.72)}" width="${n(w)}" height="${n(corn * 0.28)}" fill="${C.basalt}"/>`;
  let dent = "";
  const dw = Math.max(1.6, L.u * 0.7);
  for (let x = 2; x < w; x += Math.max(4, L.u * 1.6)) dent += `M${n(x)} ${n(top + corn * 0.4)}h${n(dw)}v${n(corn * 0.22)}h${n(-dw)}z`;
  out += `<path d="${dent}" fill="${C.shade}"/>`;
  out += `<rect x="0" y="${n(top)}" width="${n(w)}" height="${n(Math.max(1, corn * 0.12))}" fill="${C.shade}" opacity="0.7"/>`;
  /* The sun's warmth on the wall, strongest on the left, and the right end a little in shade. */
  out += `<rect x="0" y="${n(top)}" width="${n(w)}" height="${n(H)}" fill="url(#jasmineWarm)"/>`;

  /* The upper courses fade into the warm air, so no dark band sits hard under the text. */
  out += `<rect x="0" y="${n(top)}" width="${n(w)}" height="${n(H * 0.55)}" fill="url(#jasmineHaze)"/>`;

  /* The liwan: a frame (alfiz) round the arch, then the hall in shade behind the opening. */
  const fx = a + t + a * 0.14;
  const ft = apex - t - a * 0.12;
  out += `<rect x="${n(cx - fx)}" y="${n(ft)}" width="${n(fx * 2)}" height="${n(fy - ft)}" fill="${C.creamLit}" opacity="0.55"/>`;
  out += `<path d="M${n(cx - fx)} ${n(fy)}V${n(ft)}H${n(cx + fx)}V${n(fy)}" fill="none" stroke="${C.basalt}" stroke-width="${n(Math.max(0.8, a * 0.025))}" opacity="0.7"/>`;
  out += `<path d="${opening(L)}" fill="url(#jasmineHall)"/>`;
  /* Inside: the side walls going back, the back wall's window, the divan, and the low sun laid across the floor. */
  const back = a * 0.78;
  out += `<path d="M${n(cx - a)} ${n(fy)}V${n(spring)}L${n(cx - back)} ${n(spring + a * 0.12)}V${n(fy - a * 0.09)}Z" fill="${C.deep}" opacity="0.45"/>`;
  out += `<path d="M${n(cx + a)} ${n(fy)}V${n(spring)}L${n(cx + back)} ${n(spring + a * 0.12)}V${n(fy - a * 0.09)}Z" fill="${C.hall}" opacity="0.5"/>`;
  const ww = a * 0.36;
  const wy = fy - a * 0.95;
  out += `<path d="M${n(cx - ww / 2)} ${n(wy + ww * 1.1)}V${n(wy)}Q${n(cx - ww / 2)} ${n(wy - ww * 0.55)} ${n(cx)} ${n(wy - ww * 0.75)}Q${n(cx + ww / 2)} ${n(wy - ww * 0.55)} ${n(cx + ww / 2)} ${n(wy)}V${n(wy + ww * 1.1)}Z" fill="${C.amber}" opacity="0.55"/>`;
  let grille = "";
  for (let i = 1; i < 4; i++) grille += `M${n(cx - ww / 2 + (ww * i) / 4)} ${n(wy - ww * 0.5)}V${n(wy + ww * 1.1)}`;
  for (let i = 1; i < 4; i++) grille += `M${n(cx - ww / 2)} ${n(wy + (ww * 1.1 * i) / 4)}H${n(cx + ww / 2)}`;
  out += `<path d="${grille}" stroke="${C.copperDeep}" stroke-width="${n(Math.max(0.6, a * 0.018))}"/>`;
  out += `<path d="M${n(cx - a * 0.9)} ${n(fy - a * 0.05)}L${n(cx - a * 0.08)} ${n(fy - a * 0.05)}L${n(cx + a * 0.55)} ${n(fy - a * 0.5)}L${n(cx + a * 0.25)} ${n(fy - a * 0.5)}Z" fill="${C.amber}" opacity="0.22"/>`;
  out += `<rect x="${n(cx - back)}" y="${n(fy - a * 0.28)}" width="${n(back * 2)}" height="${n(a * 0.19)}" rx="${n(a * 0.04)}" fill="${C.copperDeep}"/>`;
  out += `<rect x="${n(cx - back)}" y="${n(fy - a * 0.28)}" width="${n(back * 2)}" height="${n(a * 0.06)}" rx="${n(a * 0.03)}" fill="${C.copper}"/>`;
  for (let i = 0; i < 5; i++) out += `<rect x="${n(cx - back + a * 0.06 + i * ((back * 2 - a * 0.12) / 5))}" y="${n(fy - a * 0.4)}" width="${n((back * 2 - a * 0.12) / 5 - a * 0.04)}" height="${n(a * 0.15)}" rx="${n(a * 0.05)}" fill="${i % 2 ? C.copper : C.dusk}" opacity="0.9"/>`;
  out += `<rect x="${n(cx - a)}" y="${n(fy - a * 0.06)}" width="${n(a * 2)}" height="${n(a * 0.06)}" fill="${C.hall}"/>`;
  /* The lantern on its chain from the crown of the arch. */
  const ly = apex + a * 0.55;
  out += `<path d="M${n(cx)} ${n(apex + 1)}V${n(ly - a * 0.1)}" stroke="${C.copperDeep}" stroke-width="${n(Math.max(0.5, a * 0.012))}"/>`;
  out += `<circle cx="${n(cx)}" cy="${n(ly + a * 0.04)}" r="${n(a * 0.22)}" fill="url(#jasmineLamp)"/>`;
  out += `<path d="M${n(cx)} ${n(ly - a * 0.1)}L${n(cx + a * 0.06)} ${n(ly)}L${n(cx + a * 0.05)} ${n(ly + a * 0.1)}L${n(cx)} ${n(ly + a * 0.16)}L${n(cx - a * 0.05)} ${n(ly + a * 0.1)}L${n(cx - a * 0.06)} ${n(ly)}Z" fill="${C.copper}"/>`;
  out += `<path d="M${n(cx - a * 0.03)} ${n(ly)}H${n(cx + a * 0.03)}V${n(ly + a * 0.08)}H${n(cx - a * 0.03)}Z" fill="${C.sun}" opacity="0.9"/>`;

  /* The voussoirs: seventeen wedges, cream and basalt by turns, a basalt keystone at the crown. */
  const N = 17;
  for (let i = 0; i < N; i++) {
    const s0 = i / N;
    const s1 = (i + 1) / N;
    const sm = s0 < 0.5 && s1 > 0.5 ? 0.5 : (s0 + s1) / 2;
    const ins = [archAt(L, s0, 0), archAt(L, sm, 0), archAt(L, s1, 0)];
    const outs = [archAt(L, s1, t), archAt(L, sm, t), archAt(L, s0, t)];
    const pts = [...ins, ...outs].map(([x, yy]) => `${n(x)},${n(yy)}`).join(" ");
    out += `<polygon points="${pts}" fill="${i % 2 ? C.creamLit : C.basalt}" stroke="${C.shade}" stroke-width="0.5"/>`;
  }
  /* The molding round the arch, and the jambs' capitals. */
  const [kx, ky] = archAt(L, 0.5, t * 1.18);
  const ro = L.r + t * 1.18;
  out += `<path d="M${n(cx - a - t * 1.18)} ${n(spring)}A${n(ro)} ${n(ro)} 0 0 1 ${n(kx)} ${n(ky)}A${n(ro)} ${n(ro)} 0 0 1 ${n(cx + a + t * 1.18)} ${n(spring)}" fill="none" stroke="${C.basalt}" stroke-width="${n(Math.max(0.7, a * 0.02))}"/>`;
  for (const sd of [-1, 1]) {
    out += `<rect x="${n(sd < 0 ? cx - a - t : cx + a)}" y="${n(spring - a * 0.02)}" width="${n(t)}" height="${n(a * 0.07)}" fill="${C.creamLit}" stroke="${C.shade}" stroke-width="0.5"/>`;
    out += `<rect x="${n(sd < 0 ? cx - a - t : cx + a)}" y="${n(spring + a * 0.05)}" width="${n(t)}" height="${n(fy - spring - a * 0.05)}" fill="${C.cream}" opacity="0.35"/>`;
    /* A rosette in each spandrel. */
    const rx = cx + sd * a * 0.98;
    const ry = apex + a * 0.08;
    const rr = a * 0.15;
    out += `<circle cx="${n(rx)}" cy="${n(ry)}" r="${n(rr)}" fill="${C.basalt}"/><path d="${flowerPath(rx, ry, rr * 0.86, -Math.PI / 2)}" fill="${C.creamLit}"/><circle cx="${n(rx)}" cy="${n(ry)}" r="${n(rr * 0.24)}" fill="${C.copper}"/>`;
  }

  /* A latticed window each side: a joggled lintel, a round light above it, wooden lattice within. */
  const side = w / 2 - fx;
  for (const sd of [-1, 1]) {
    const wx = cx + sd * (fx + side * 0.5);
    const wwid = Math.min(side * 0.46, a * 0.62);
    const sill = fy - H * 0.2;
    const wtop = sill - wwid * 1.35;
    out += `<rect x="${n(wx - wwid / 2 - 2)}" y="${n(wtop - 2)}" width="${n(wwid + 4)}" height="${n(sill - wtop + 4)}" fill="${C.creamLit}"/>`;
    out += `<rect x="${n(wx - wwid / 2)}" y="${n(wtop)}" width="${n(wwid)}" height="${n(sill - wtop)}" fill="${C.copperDeep}"/>`;
    let lat = "";
    const st = wwid / 5;
    for (let i = -6; i <= 6; i++) {
      lat += `M${n(wx - wwid / 2 + i * st)} ${n(wtop)}L${n(wx - wwid / 2 + i * st + (sill - wtop))} ${n(sill)}`;
      lat += `M${n(wx + wwid / 2 - i * st)} ${n(wtop)}L${n(wx + wwid / 2 - i * st - (sill - wtop))} ${n(sill)}`;
    }
    out += `<clipPath id="jasmineWin${sd < 0 ? "L" : "R"}"><rect x="${n(wx - wwid / 2)}" y="${n(wtop)}" width="${n(wwid)}" height="${n(sill - wtop)}"/></clipPath>`;
    out += `<path d="${lat}" stroke="${C.copper}" stroke-width="${n(Math.max(0.6, wwid * 0.035))}" clip-path="url(#jasmineWin${sd < 0 ? "L" : "R"})"/>`;
    /* The lintel: five stones, basalt and cream by turns. */
    const lh = wwid * 0.24;
    for (let i = 0; i < 5; i++) {
      const x0 = wx - wwid / 2 - 2 + ((wwid + 4) * i) / 5;
      out += `<rect x="${n(x0)}" y="${n(wtop - 2 - lh)}" width="${n((wwid + 4) / 5)}" height="${n(lh)}" fill="${i % 2 ? C.creamLit : C.basalt}" stroke="${C.shade}" stroke-width="0.4"/>`;
    }
    const oy = wtop - 2 - lh - wwid * 0.36;
    out += `<circle cx="${n(wx)}" cy="${n(oy)}" r="${n(wwid * 0.27)}" fill="${C.creamLit}" stroke="${C.basalt}" stroke-width="${n(Math.max(0.6, wwid * 0.03))}"/>`;
    out += `<path d="${flowerPath(wx, oy, wwid * 0.2, -Math.PI / 2)}" fill="${C.copperDeep}" opacity="0.8"/>`;
    out += `<rect x="${n(wx - wwid / 2 - 4)}" y="${n(sill + 1)}" width="${n(wwid + 8)}" height="${n(Math.max(2, wwid * 0.07))}" fill="${C.creamLit}" stroke="${C.shade}" stroke-width="0.4"/>`;
  }
  /* The plinth along the foot of the wall. */
  out += `<rect x="0" y="${n(fy - Math.max(3, H * 0.025))}" width="${n(w)}" height="${n(Math.max(3, H * 0.025))}" fill="${C.creamLit}"/>`;
  return out;
}

/* The paving: warm stone in perspective, pale near the wall. */
function paving(w: number, h: number, L: L): string {
  const { fy, cx, H } = L;
  let out = `<rect x="0" y="${n(fy)}" width="${n(w)}" height="${n(h - fy)}" fill="url(#jasmineFloor)"/>`;
  const vy = fy - H * 2.6;
  const rows = [0, 0.09, 0.21, 0.37, 0.58, 0.84, 1.15];
  const cols = 9;
  const xAt = (j: number, y: number) => {
    const xb = cx + (j - cols / 2) * (w / 4.2);
    return cx + (xb - cx) * ((y - vy) / (h - vy));
  };
  for (let i = 0; i < rows.length - 1; i++) {
    const y0 = fy + (h - fy) * rows[i];
    const y1 = Math.min(h, fy + (h - fy) * rows[i + 1]);
    for (let j = 0; j < cols; j++) {
      if ((i + j) % 2 === 0) continue;
      out += `<polygon points="${n(xAt(j, y0))},${n(y0)} ${n(xAt(j + 1, y0))},${n(y0)} ${n(xAt(j + 1, y1))},${n(y1)} ${n(xAt(j, y1))},${n(y1)}" fill="${C.pavingDark}" opacity="0.13"/>`;
    }
  }
  let lines = "";
  for (let i = 1; i < rows.length - 1; i++) {
    const y = fy + (h - fy) * rows[i];
    lines += `M0 ${n(y)}H${n(w)}`;
  }
  for (let j = 0; j <= cols; j++) lines += `M${n(xAt(j, fy))} ${n(fy)}L${n(xAt(j, h))} ${n(h)}`;
  out += `<path d="${lines}" stroke="${C.shade}" stroke-width="0.7" opacity="0.6"/>`;
  /* The wall's own shade along its foot. */
  out += `<rect x="0" y="${n(fy)}" width="${n(w)}" height="${n(Math.max(3, H * 0.05))}" fill="url(#jasmineFoot)"/>`;
  return out;
}

/* The basin: eight sided, carved, ablaq along its rim, water in it and a small jet. */
function basin(L: L): string {
  const { bx, by, R } = L;
  const k = 0.3;
  const bh = R * 0.2;
  const pt = (i: number, rr: number): [number, number] => {
    const a = ((i + 0.5) * Math.PI) / 4;
    return [bx + rr * Math.cos(a), by + rr * k * Math.sin(a)];
  };
  const oct = (rr: number, dy = 0) =>
    Array.from({ length: 8 }, (_, i) => pt(i, rr))
      .map(([x, y]) => `${n(x)},${n(y + dy)}`)
      .join(" ");
  /* Its long shadow, thrown right and toward us by the low sun. */
  let out = `<ellipse cx="${n(bx + R * 0.42)}" cy="${n(by + R * 0.3)}" rx="${n(R * 1.25)}" ry="${n(R * 0.3)}" fill="${C.dusk}" opacity="0.2"/>`;
  /* The faces toward us: lit on the left, the far right in shade. */
  for (let i = 0; i < 3; i++) {
    const [x0, y0] = pt(i, R);
    const [x1, y1] = pt(i + 1, R);
    const fill = i === 0 ? C.shade : i === 1 ? C.cream : C.creamLit;
    out += `<polygon points="${n(x0)},${n(y0)} ${n(x1)},${n(y1)} ${n(x1)},${n(y1 + bh)} ${n(x0)},${n(y0 + bh)}" fill="${fill}"/>`;
    /* A basalt band carved round the middle, with an inset panel. */
    out += `<polygon points="${n(x0)},${n(y0 + bh * 0.42)} ${n(x1)},${n(y1 + bh * 0.42)} ${n(x1)},${n(y1 + bh * 0.62)} ${n(x0)},${n(y0 + bh * 0.62)}" fill="${C.basalt}" opacity="${i === 0 ? 0.85 : 0.75}"/>`;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2 + bh * 0.52;
    out += `<circle cx="${n(mx)}" cy="${n(my)}" r="${n(bh * 0.17)}" fill="${C.creamLit}"/>`;
  }
  /* The rim, inlaid, and the water. */
  out += `<polygon points="${oct(R)}" fill="${C.creamLit}"/>`;
  out += `<polygon points="${oct(R * 0.94)}" fill="none" stroke="${C.basalt}" stroke-width="${n(Math.max(0.8, R * 0.025))}"/>`;
  out += `<polygon points="${oct(R * 0.86)}" fill="url(#jasmineWater)"/>`;
  /* The wall and the sky in the water: a dark band behind, a pale sheen in front. */
  out += `<ellipse cx="${n(bx - R * 0.1)}" cy="${n(by + R * 0.12)}" rx="${n(R * 0.5)}" ry="${n(R * 0.05)}" fill="${C.glint}" opacity="0.35"/>`;
  out += `<ellipse cx="${n(bx + R * 0.25)}" cy="${n(by + R * 0.06)}" rx="${n(R * 0.3)}" ry="${n(R * 0.03)}" fill="${C.glint}" opacity="0.3"/>`;
  /* The jet: a small stone stem, a thin rising thread and its falling crown. */
  const top = by - R * 0.72;
  out += `<rect x="${n(bx - R * 0.045)}" y="${n(by - R * 0.12)}" width="${n(R * 0.09)}" height="${n(R * 0.12)}" fill="${C.creamLit}"/>`;
  out += `<ellipse cx="${n(bx)}" cy="${n(by - R * 0.12)}" rx="${n(R * 0.09)}" ry="${n(R * 0.03)}" fill="${C.cream}"/>`;
  out += `<path d="M${n(bx)} ${n(by - R * 0.13)}V${n(top)}" stroke="${C.glint}" stroke-width="${n(Math.max(1, R * 0.022))}" stroke-linecap="round" opacity="0.9"/>`;
  for (const sd of [-1, 1])
    for (const f of [0.5, 0.36])
      out += `<path d="M${n(bx)} ${n(top)}Q${n(bx + sd * R * f * 0.8)} ${n(top - R * 0.06)} ${n(bx + sd * R * f)} ${n(by - R * 0.02)}" fill="none" stroke="${C.glint}" stroke-width="${n(Math.max(0.6, R * 0.011))}" opacity="0.7"/>`;
  out += `<circle cx="${n(bx)}" cy="${n(top)}" r="${n(R * 0.03)}" fill="${C.glint}"/>`;
  for (const sd of [-1, 1]) out += `<ellipse cx="${n(bx + sd * R * 0.5)}" cy="${n(by - R * 0.01)}" rx="${n(R * 0.07)}" ry="${n(R * 0.02)}" fill="none" stroke="${C.glint}" stroke-width="0.7" opacity="0.7"/>`;
  return out;
}

/* The lemon tree in its stone planter, on the left. */
function lemon(w: number, h: number, L: L): string {
  const { u, fy, H } = L;
  const tx = w * 0.13;
  const pw = 15 * u;
  const pb = fy + Math.max(4, (h - fy) * 0.12);
  const ph = Math.max(16, H * 0.24);
  let out = `<path d="M${n(tx - pw / 2)} ${n(pb)}h${n(pw)}l${n(pw * 1.3)} ${n(ph * 0.22)}h${n(-pw * 1.1)}z" fill="${C.dusk}" opacity="0.2"/>`;
  /* The planter: a raised bed of cream stone, a basalt course and a carved panel, its lit side to the left. */
  out += `<rect x="${n(tx - pw / 2)}" y="${n(pb - ph)}" width="${n(pw)}" height="${n(ph)}" fill="${C.cream}"/>`;
  out += `<rect x="${n(tx - pw / 2)}" y="${n(pb - ph * 0.62)}" width="${n(pw)}" height="${n(ph * 0.16)}" fill="${C.basalt}"/>`;
  out += `<rect x="${n(tx - pw * 0.3)}" y="${n(pb - ph * 0.38)}" width="${n(pw * 0.6)}" height="${n(ph * 0.26)}" fill="none" stroke="${C.shade}" stroke-width="0.8"/>`;
  out += `<path d="${flowerPath(tx, pb - ph * 0.25, ph * 0.09, -Math.PI / 2)}" fill="${C.basalt}" opacity="0.7"/>`;
  out += `<rect x="${n(tx + pw * 0.18)}" y="${n(pb - ph)}" width="${n(pw * 0.32)}" height="${n(ph)}" fill="${C.dusk}" opacity="0.2"/>`;
  out += `<rect x="${n(tx - pw / 2 - 2.5)}" y="${n(pb - ph - 4)}" width="${n(pw + 5)}" height="5" rx="1" fill="${C.creamLit}" stroke="${C.shade}" stroke-width="0.5"/>`;
  const soil = new Pen();
  for (let i = 0; i < 14; i++) soil.leaf(tx - pw * 0.45 + pw * 0.9 * rnd(i, 57), pb - ph - 4, u * (1.6 + rnd(i, 58)), -Math.PI / 2 + (rnd(i, 59) - 0.5) * 2.2, rnd(i, 60));
  out += soil.ink(1);
  /* The trunk, a little crooked. */
  const ct = fy - H * 0.62;
  const ry = Math.min(14 * u, H * 0.42);
  const rx = ry * 1.12;
  out += `<path d="M${n(tx - 2.4)} ${n(pb - ph - 2)}Q${n(tx - 4)} ${n(ct + ry * 0.6)} ${n(tx + 1)} ${n(ct + ry * 0.3)}L${n(tx + 3)} ${n(ct + ry * 0.32)}Q${n(tx)} ${n(ct + ry * 0.6)} ${n(tx + 2.4)} ${n(pb - ph - 2)}Z" fill="${C.trunk}"/>`;
  /* The crown: dark masses, then lighter ones toward the sun on the left, then leaves at the edge. */
  const blobs: [number, number, number, string][] = [
    [0, 0.1, 0.72, C.leafDeep],
    [-0.45, 0.2, 0.55, C.leafDeep],
    [0.48, 0.18, 0.55, C.leafDeep],
    [-0.15, -0.38, 0.55, C.leafDeep],
    [0.3, -0.3, 0.5, C.leaf],
    [-0.42, -0.12, 0.45, C.leaf],
    [-0.15, 0.05, 0.4, C.leaf],
    [-0.5, -0.32, 0.3, C.leafLight],
    [-0.25, -0.55, 0.28, C.leafLight],
  ];
  for (const [bx, byy, br, fill] of blobs) out += `<ellipse cx="${n(tx + bx * rx)}" cy="${n(ct + byy * ry)}" rx="${n(br * rx)}" ry="${n(br * ry * 0.92)}" fill="${fill}"/>`;
  const P = new Pen();
  for (let i = 0; i < 150; i++) {
    const a = rnd(i, 51) * 6.283;
    const rr = i < 90 ? 0.72 + rnd(i, 52) * 0.36 : rnd(i, 52) * 0.7;
    const x = tx + Math.cos(a) * rx * rr;
    const y = ct + Math.sin(a) * ry * rr;
    const sun = (-Math.cos(a) * 0.5 - Math.sin(a) * 0.5) * rr;
    P.leaf(x, y, u * (2.1 + rnd(i, 53) * 0.9), a + (rnd(i, 54) - 0.5) * 1.6, Math.min(0.99, Math.max(0, rnd(i, 56) * 0.7 + sun * 0.5)), 0.4);
  }
  out += P.ink(1);
  let fruit = "";
  let shade = "";
  let shine = "";
  for (let i = 0; i < 13; i++) {
    const a = rnd(i, 61) * 6.283;
    const rr = 0.2 + rnd(i, 62) * 0.62;
    const x = tx + Math.cos(a) * rx * rr;
    const y = ct + Math.sin(a) * ry * rr + ry * 0.08;
    const s = u * (0.85 + rnd(i, 63) * 0.25);
    fruit += `M${n(x - s * 1.2)} ${n(y)}a${n(s * 1.2)} ${n(s)} 0 1 0 ${n(s * 2.4)} 0a${n(s * 1.2)} ${n(s)} 0 1 0 ${n(-s * 2.4)} 0`;
    shade += `M${n(x)} ${n(y + s * 0.55)}a${n(s * 0.8)} ${n(s * 0.45)} 0 1 0 ${n(s * 1.1)} -${n(s * 0.5)}Z`;
    shine += dot(x - s * 0.45, y - s * 0.35, s * 0.28);
  }
  out += `<path d="${fruit}" fill="${C.lemon}"/><path d="${shade}" fill="${C.lemonDeep}" opacity="0.55"/><path d="${shine}" fill="${C.sun}" opacity="0.75"/>`;
  return out;
}

/* Jasmine on the wall: a vine climbing on the right and its spill over the cornice, a smaller spill on the left. */
function vines(w: number, h: number, L: L): string {
  const { u, top, fy, H } = L;
  const s = Math.max(4.6, u * 1.7);
  const P = new Pen();
  /* The climbing stem on the right, from the paving up to the cornice. */
  const vx = w * 0.9;
  const stem = `<path d="M${n(vx + 2)} ${n(fy + 2)}C${n(vx - 8)} ${n(fy - H * 0.3)} ${n(vx + 10)} ${n(fy - H * 0.6)} ${n(vx - 2)} ${n(top + 4)}" fill="none" stroke="${C.trunk}" stroke-width="${n(Math.max(1.4, u * 0.45))}" stroke-linecap="round"/>`;
  spray(P, vx + 1, fy - H * 0.12, H * 0.4, -1.95, 0.08, s, 71, 0.4);
  spray(P, vx - 1, fy - H * 0.4, H * 0.42, -1.2, -0.1, s, 72, 0.5);
  spray(P, vx, fy - H * 0.58, H * 0.4, -2.1, 0.12, s, 73, 0.5);
  /* The mass along the cornice and its hanging falls, heavier toward the right. */
  mass(P, w * 0.7, w + 6, top + 2, s * 2.2, s, 74, Math.round(w * 0.3 * 0.7));
  for (let i = 0; i < 5; i++) {
    const x = w * (0.72 + i * 0.065);
    spray(P, x, top + 2, H * (0.14 + rnd(i, 75) * 0.3), 1.35 + (rnd(i, 76) - 0.5) * 0.9, (rnd(i, 77) - 0.5) * 0.16, s * 0.95, 80 + i, 0.65, 0.1);
  }
  /* A smaller spill on the left, above the lemon tree. */
  mass(P, -6, w * 0.25, top + 2, s * 2, s, 90, Math.round(w * 0.25 * 0.6));
  for (let i = 0; i < 3; i++) spray(P, w * (0.03 + i * 0.08), top + 2, H * (0.15 + rnd(i, 91) * 0.18), 1.55 + (rnd(i, 92) - 0.5) * 0.5, -0.02, s * 0.9, 95 + i, 0.55, 0.15);
  return stem + P.ink(Math.max(0.7, u * 0.22));
}

/* Jasmine hanging softly in the top corners, as if from a vine on the roof above. */
function corners(w: number, h: number): string {
  const s = Math.max(6, w * 0.024);
  const reach = Math.min(w * 0.3, h * 0.15);
  const P = new Pen();
  for (const sd of [-1, 1]) {
    const x0 = sd < 0 ? 0 : w;
    const X = (v: number) => x0 - sd * v;
    const seed = sd < 0 ? 100 : 200;
    /* A clump in the very corner, densest at the edge, flowers over it. */
    for (let i = 0; i < 46; i++) {
      const a = rnd(i, seed) * Math.PI * 0.5;
      const rr = Math.sqrt(rnd(i, seed + 1));
      const x = X(Math.cos(a) * reach * 0.62 * rr);
      const y = Math.sin(a) * reach * 0.42 * rr - 2;
      P.leaf(x, y, s * (0.9 + rnd(i, seed + 2) * 0.5), rnd(i, seed + 3) * 6.28, Math.min(0.99, rnd(i, seed + 4) * 0.75 + (sd < 0 ? 0.2 : 0)));
      if (rnd(i, seed + 5) < 0.42) P.flower(x + s * 0.2, y + s * 0.15, s * (0.5 + rnd(i, seed + 6) * 0.14), rnd(i, seed + 7) * 6.28);
    }
    /* Sprays falling out of it, one long, the others shorter. */
    const ang = (v: number) => (sd < 0 ? v : Math.PI - v);
    spray(P, X(reach * 0.5), reach * 0.12, reach * 0.62, ang(0.55), sd * -0.0 + (sd < 0 ? 0.11 : -0.11), s, seed + 10, 0.7, 0.15);
    spray(P, X(reach * 0.18), reach * 0.3, reach * 0.55, ang(1.25), sd < 0 ? 0.04 : -0.04, s * 0.95, seed + 11, 0.7, 0.15);
    spray(P, X(reach * 0.62), 0, reach * 0.42, ang(0.35), sd < 0 ? 0.14 : -0.14, s * 0.9, seed + 12, 0.65, 0.15);
  }
  return P.ink(Math.max(0.8, s * 0.13));
}

/* The defs: every id begins with the look's name. */
function defs(L: L): string {
  return (
    `<defs>` +
    `<radialGradient id="jasmineSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.sun}" stop-opacity="0.95"/><stop offset="0.25" stop-color="${C.sun}" stop-opacity="0.55"/><stop offset="0.6" stop-color="${C.amber}" stop-opacity="0.12"/><stop offset="1" stop-color="${C.amber}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="jasmineHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.haze}" stop-opacity="0.6"/><stop offset="1" stop-color="${C.haze}" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="jasmineWarm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.amber}" stop-opacity="0.22"/><stop offset="0.55" stop-color="${C.amber}" stop-opacity="0.05"/><stop offset="1" stop-color="${C.dusk}" stop-opacity="0.16"/></linearGradient>` +
    `<linearGradient id="jasmineHall" gradientUnits="userSpaceOnUse" x1="0" y1="${n(L.apex)}" x2="0" y2="${n(L.fy)}"><stop offset="0" stop-color="${C.deep}"/><stop offset="0.55" stop-color="${C.hall}"/><stop offset="1" stop-color="${C.dusk}"/></linearGradient>` +
    `<radialGradient id="jasmineLamp" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.amber}" stop-opacity="0.75"/><stop offset="1" stop-color="${C.amber}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="jasmineWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.waterDeep}"/><stop offset="0.6" stop-color="${C.water}"/><stop offset="1" stop-color="${C.glint}"/></linearGradient>` +
    `<linearGradient id="jasmineFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.creamLit}"/><stop offset="1" stop-color="${C.paving}"/></linearGradient>` +
    `<linearGradient id="jasmineFoot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.dusk}" stop-opacity="0.3"/><stop offset="1" stop-color="${C.dusk}" stop-opacity="0"/></linearGradient>` +
    `</defs>`
  );
}

/* The low sun's warmth across the court: rays from the corner, a wash on the wall, a lit patch on the paving. Laid over the scenery and breathed. */
export function light(w: number, h: number, id = "jasmineRay", k = 1): string {
  const L = layout(w, h);
  const { fy, top, H } = L;
  let out = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.sun}" stop-opacity="0.5"/><stop offset="1" stop-color="${C.sun}" stop-opacity="0"/></linearGradient></defs>`;
  for (const [a, b] of [
    [0.18, 0.3],
    [0.42, 0.5],
    [0.66, 0.72],
  ])
    for (const f of [1, 0.6, 0.25]) {
      const m = (a + b) / 2;
      const hw = ((b - a) / 2) * f;
      out += `<polygon points="${n(-w * 0.1)},${n(h * (m - hw) * 0.25)} ${n(-w * 0.1)},${n(h * (m + hw) * 0.25)} ${n(w * 1.1)},${n(h * (m + hw + 0.35))} ${n(w * 1.1)},${n(h * (m - hw + 0.3))}" fill="url(#${id})" opacity="${n(0.13 * k)}"/>`;
    }
  out += `<polygon points="${n(-w * 0.1)},${n(top)} ${n(w * 1.1)},${n(top)} ${n(w * 1.1)},${n(top + H * 0.58)} ${n(-w * 0.1)},${n(top + H * 0.22)}" fill="${C.amber}" opacity="${n(0.14 * k)}"/>`;
  out += `<polygon points="${n(w * 0.25)},${n(fy + 2)} ${n(w * 0.75)},${n(fy + 2)} ${n(w * 0.95)},${n(h)} ${n(w * 0.38)},${n(h)}" fill="${C.sun}" opacity="${n(0.18 * k)}"/>`;
  return out;
}

export function scenery(w: number, h: number): string {
  const L = layout(w, h);
  const sun = `<circle cx="${n(w * 0.06)}" cy="${n(h * 0.04)}" r="${n(Math.max(w, h * 0.5) * 0.8)}" fill="url(#jasmineSun)"/>`;
  /* The wall's own shade: a long slant across its lower left, cast by the court's near wall. */
  const shade = `<polygon points="0,${n(L.top + L.H * 0.5)} ${n(w * 0.5)},${n(L.fy)} 0,${n(L.fy)}" fill="${C.dusk}" opacity="0.14"/>`;
  return defs(L) + sun + light(w, h, "jasmineRayStill", 0.5) + wall(w, L) + shade + paving(w, h, L) + vines(w, h, L) + lemon(w, h, L) + basin(L) + corners(w, h);
}
