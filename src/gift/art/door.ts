import { GIFT_DOOR as D, SCENE_SKY, type PrivateKey } from "../../theme/tokens";

import { bloom, leaf as frond, shades, type Tone } from "./garden";
import { emblem } from "./sky";

/*
  The door her welcome opens with (owner, 27 Dec: the first page was empty
  and could have been anybody's). It fills the screen: a cusped arch in a
  rose wall, two lacquered leaves with lamplight behind their lattice, an enamel
  of each of her places, and a velvet field across the seam where her name
  sits. The name itself, and which places, come with the gift.

  Drawn in units where the screen is 393 wide; H is the screen's height in
  the same units.
*/
const n = (v: number) => String(Math.round(v * 10) / 10);
const CX = 196.5;
const LEFT = 24;
const RIGHT = 393 - LEFT;

export function plan(w: number, h: number) {
  const u = w / 393;
  const H = h / u;
  const f = H / 852;
  const apex = Math.max(44, 66 * f);
  const foot = H - 60 * f;
  const spring = apex + 150 * f;
  const row = 116 * f;
  const top1 = spring + 14 * f;
  const mid = top1 + row + 102 * f;
  const top2 = mid + 100 * f;
  const kick = top2 + row + 12 * f;
  return { u, H, f, apex, foot, spring, row, top1, mid, top2, kick, left: LEFT, right: RIGHT };
}
type Plan = ReturnType<typeof plan>;

/* The arch: four foils up each side to a point. `pad` draws it that much larger. */
function arch(p: Plan, pad = 0): string {
  const hw = CX - LEFT + pad;
  const tall = p.spring - p.apex;
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return [CX - hw * Math.cos(a), p.spring - (tall * 0.84 + pad) * Math.sin(a)] as const;
  };
  const left = [0, 27, 52, 74].map(at);
  const arc = (a: readonly [number, number], b: readonly [number, number]) => {
    const r = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.55;
    return `A${n(r)} ${n(r)} 0 0 1 ${n(b[0])} ${n(b[1])}`;
  };
  let d = `M${n(CX - hw)} ${n(p.foot + pad)}V${n(p.spring)}`;
  for (let i = 1; i < left.length; i++) d += arc(left[i - 1], left[i]);
  const [lx, ly] = left[3];
  const tip = p.apex - pad * 1.3;
  d += `Q${n(lx + 26)} ${n(ly - 12)} ${CX} ${n(tip)}Q${n(2 * CX - lx - 26)} ${n(ly - 12)} ${n(2 * CX - lx)} ${n(ly)}`;
  const right = left.map(([x, y]) => [2 * CX - x, y] as const).reverse();
  for (let i = 1; i < right.length; i++) d += arc(right[i - 1], right[i]);
  return `${d}V${n(p.foot + pad)}z`;
}

/* A rosette seen from the front, and a leaf. */
function flower(x: number, y: number, r: number, petals: number, fill: string, heart: string, turn = 0): string {
  let d = "";
  for (let i = 0; i < petals; i++) {
    const a = turn + (i / petals) * 6.2832;
    const s = 3.1416 / petals;
    const q = (t: number, k: number) => `${n(x + Math.cos(a + t) * r * k)} ${n(y + Math.sin(a + t) * r * k)}`;
    d += `M${n(x)} ${n(y)}C${q(-s * 1.1, 0.6)} ${q(-s * 0.7, 1.02)} ${q(0, 1)}C${q(s * 0.7, 1.02)} ${q(s * 1.1, 0.6)} ${n(x)} ${n(y)}z`;
  }
  return `<path d="${d}" fill="${fill}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.24)}" fill="${heart}"/>`;
}
const leaf = (x: number, y: number, len: number, a: number) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const q = (l: number, o: number) => `${n(x + c * l * len - s * o * len)} ${n(y + s * l * len + c * o * len)}`;
  return `M${n(x)} ${n(y)}Q${q(0.45, 0.34)} ${q(1, 0)}Q${q(0.45, -0.3)} ${n(x)} ${n(y)}z`;
};

/* What the garden left on the wall: a few of its flowers in each upper corner, and nothing else (owner, 27 Dec: the door was cluttered). */
type Head = readonly [Parameters<typeof bloom>[1], Tone, number, number, number];
const CORNER: readonly Head[] = [["cosmos", "lilac", 74, 14, 25], ["daisy", "cream", 14, 88, 22], ["peony", "pink", 24, 34, 40], ["blossom", "coral", 62, 56, 15], ["blossom", "blush", 108, 10, 15], ["blossom", "butter", 12, 122, 12]];

/* The wall round the door, and the step under it. Transparent where the door stands. */
export function surround(w: number, h: number): string {
  const p = plan(w, h);
  const { H, foot } = p;
  const a = arch(p);
  const corner = `${frond("gdf", 90, 20, 44, 108)}${frond("gdf", 20, 100, 44, 168)}${frond("gdf", 60, 60, 38, 140)}${CORNER.map(([kind, tone, x, y, r], k) => bloom("gdf", kind, x, y, r, tone, k)).join("")}`;
  return `<defs>
<linearGradient id="gd-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${D.wall}"/><stop offset="1" stop-color="${D.wallDeep}"/></linearGradient>
<linearGradient id="gd-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${D.goldPale}"/><stop offset="0.4" stop-color="${D.gold}"/><stop offset="0.7" stop-color="${D.goldDeep}"/><stop offset="1" stop-color="${D.gold}"/></linearGradient>${shades("gdf")}
</defs>
<g transform="scale(${p.u})">
<path fill-rule="evenodd" d="M0 0H393V${n(H)}H0z${a}" fill="url(#gd-t)"/>
<path d="${a}" fill="none" stroke="${D.goldDeep}" stroke-width="7"/>
<path d="${a}" fill="none" stroke="url(#gd-g)" stroke-width="4"/>
<path d="M0 ${n(foot)}H393V${n(H)}H0z" fill="${D.wallDeep}"/>
<path d="M0 ${n(foot - 2)}H393v7H0z" fill="url(#gd-g)"/>
${corner}<g transform="translate(393 0) scale(-1 1)">${corner}</g>
</g>`;
}

/*
  The screen in the head of the door, as jali is cut: pointed cells between
  waving bars. Not the common star and cross tiling, whose
  gaps are crosses. Rows are counted up from the rail.
*/
function lattice(p: Plan): string {
  const s = 28.75;
  const v = 38;
  let bars = "";
  for (let y = p.spring, r = 0; y > p.apex - v; y -= v / 2, r++)
    for (let k = -13; k <= 13; k++) {
      if ((k + r) % 2) continue;
      const x = CX + (k * s) / 2;
      const c = y - v / 2;
      const h2 = v / 2;
      bars += `M${n(x)} ${n(c - h2)}C${n(x + 1)} ${n(c - h2 * 0.5)} ${n(x + s / 2)} ${n(c - h2 * 0.5)} ${n(x + s / 2)} ${n(c)}C${n(x + s / 2)} ${n(c + h2 * 0.5)} ${n(x + 1)} ${n(c + h2 * 0.5)} ${n(x)} ${n(c + h2)}C${n(x - 1)} ${n(c + h2 * 0.5)} ${n(x - s / 2)} ${n(c + h2 * 0.5)} ${n(x - s / 2)} ${n(c)}C${n(x - s / 2)} ${n(c - h2 * 0.5)} ${n(x - 1)} ${n(c - h2 * 0.5)} ${n(x)} ${n(c - h2)}z`;
    }
  return bars;
}

/* What belongs to each place, set round its outline: palms and a dhow, lotus, a sail, blossom. In the enamel's own box, base at `y`. */
function extras(look: PrivateKey, x: number, y: number, wide: number, k: number): string {
  const palm = (px: number, tall: number) => {
    let d = `M${n(px - 0.9)} ${n(y)}Q${n(px + 1.6)} ${n(y - tall * 0.5)} ${n(px)} ${n(y - tall)}h1.6Q${n(px + 3.4)} ${n(y - tall * 0.5)} ${n(px + 1.6)} ${n(y)}z`;
    for (const a of [-3.05, -2.5, -1.9, -1.2, -0.6, -0.08]) d += leaf(px + 0.8, y - tall, 13 * k, a);
    return d;
  };
  if (look === "dubai")
    return `<path d="${palm(x + 17, 34 * k)}${palm(x + 29, 25 * k)}${palm(x + wide - 14, 29 * k)}" fill="${D.ink}"/><path d="M${n(x + wide - 46)} ${n(y + 3)}q14 6 30 -1l-3 5h-23z" fill="${D.woodDeep}"/><path d="M${n(x + wide - 34)} ${n(y + 1)}V${n(y - 26 * k)}Q${n(x + wide - 14)} ${n(y - 14 * k)} ${n(x + wide - 16)} ${n(y - 1)}z" fill="${D.paper}"/>`;
  if (look === "mughal") {
    let s = "";
    for (const [q, z] of [[0.13, 1], [0.27, 0.7], [0.75, 0.75], [0.88, 1.05]] as const) {
      const cx = x + wide * q;
      s += `<path d="M${n(cx - 11 * z)} ${n(y + 5)}q${n(11 * z)} 5 ${n(22 * z)} 0z" fill="${D.tileDeep}" opacity="0.5"/><path d="${[-2.75, -2.2, -1.57, -0.94, -0.39].map((a) => leaf(cx, y + 4, 11 * z, a)).join("")}" fill="${D.rosePale}" stroke="${D.rose}" stroke-width="0.7"/>`;
    }
    return s;
  }
  if (look === "chicago") return `<path d="M${n(x + 14)} ${n(y + 3)}h17l-3 3.6h-11z" fill="${D.paper}"/><path d="M${n(x + 21)} ${n(y + 1.6)}V${n(y - 21 * k)}L${n(x + 11)} ${n(y + 1.6)}zM${n(x + 23)} ${n(y + 1.6)}V${n(y - 16 * k)}L${n(x + 31)} ${n(y + 1.6)}z" fill="${D.paper}"/>${[[0.16, 0.2, 1], [0.86, 0.24, 0.85]].map(([a, b, z]) => { let d = ""; for (let i = 0; i < 12; i++) d += `M${n(x + wide * a + Math.cos(i * 0.5236) * 3 * z)} ${n(y - 62 * k + 60 * k * b + Math.sin(i * 0.5236) * 3 * z)}L${n(x + wide * a + Math.cos(i * 0.5236) * 11 * z)} ${n(y - 62 * k + 60 * k * b + Math.sin(i * 0.5236) * 11 * z)}`; return `<path d="${d}" stroke="${z === 1 ? D.goldPale : D.rosePale}" stroke-width="1.1" stroke-linecap="round"/>`; }).join("")}`;
  if (look === "jade") {
    let s = `<path d="M${n(x + wide + 2)} ${n(y - 66 * k)}q-22 2 -34 14q-8 3 -16 2M${n(x + wide - 18)} ${n(y - 61 * k)}q-12 -2 -18 4" fill="none" stroke="${D.woodDeep}" stroke-width="1.8" stroke-linecap="round"/>`;
    for (const [a, b, z] of [[-48, -50, 4], [-40, -55, 4.6], [-33, -48, 4], [-26, -59, 4.6], [-35, -61, 3.6], [-16, -60, 5], [-9, -66, 4], [-20, -52, 3.4]] as const) s += flower(x + wide + a, y + b * k, z, 5, D.rosePale, D.rose, a);
    return s;
  }
  return "";
}
const BODY: Partial<Record<PrivateKey, string>> = { dubai: D.woodMid, mughal: D.rose, chicago: D.tileDeep, jade: D.jade };

/* A place in enamel: its own theme's sky, its outline, under a small arch. */
function enamel(id: string, look: PrivateKey | null, x: number, y: number, wide: number, tall: number): string {
  const sky = SCENE_SKY[look ?? "princess"];
  const e = look ? emblem(look) : null;
  const shape = (g: number) => `M${n(x - g)} ${n(y + tall + g)}V${n(y + tall * 0.36)}Q${n(x - g)} ${n(y + tall * 0.12 - g)} ${n(x + wide * 0.34)} ${n(y + tall * 0.08 - g)}Q${n(x + wide * 0.45)} ${n(y + tall * 0.06 - g)} ${n(x + wide / 2)} ${n(y - g * 1.4)}Q${n(x + wide * 0.55)} ${n(y + tall * 0.06 - g)} ${n(x + wide * 0.66)} ${n(y + tall * 0.08 - g)}Q${n(x + wide + g)} ${n(y + tall * 0.12 - g)} ${n(x + wide + g)} ${n(y + tall * 0.36)}V${n(y + tall + g)}z`;
  let inside = flower(x + wide / 2, y + tall * 0.58, tall * 0.3, 8, D.rose, D.goldPale);
  if (e) {
    const base = y + tall - 9;
    const k = Math.min((wide - 10) / (e.x1 - e.x0), (tall * 0.84 - 9) / (190 - e.top));
    const tx = x + wide / 2 - ((e.x0 + e.x1) / 2) * k;
    inside = `<g transform="translate(${n(tx)} ${n(base - 190 * k)}) scale(${k.toFixed(3)})"><path fill-rule="nonzero" d="${e.d}" fill="${D.goldPale}" transform="translate(-1.1 -1.1)" opacity="0.85"/><path d="${e.d}" fill="${(look && BODY[look]) || D.ink}"/></g>
<path d="M${n(x)} ${n(base)}H${n(x + wide)}V${n(y + tall)}H${n(x)}z" fill="${D.teal}"/><path d="M${n(x + 8)} ${n(base + 3)}h${n(wide * 0.3)}M${n(x + wide * 0.5)} ${n(base + 5.4)}h${n(wide * 0.36)}M${n(x + wide * 0.34)} ${n(base + 2.6)}h${n(wide * 0.2)}" stroke="${D.tealPale}" stroke-width="0.9"/>${look ? extras(look, x, base, wide, tall / 86) : ""}`;
  }
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky.top}"/><stop offset="0.6" stop-color="${sky.mid}"/><stop offset="1" stop-color="${sky.low}"/></linearGradient><radialGradient id="${id}s" cx="0.5" cy="0.95" r="0.7"><stop offset="0" stop-color="${D.lamp}" stop-opacity="0.95"/><stop offset="1" stop-color="${D.ember}" stop-opacity="0"/></radialGradient><clipPath id="${id}c"><path d="${shape(0)}"/></clipPath></defs>
<path d="${shape(4)}" fill="${D.woodDeep}" stroke="${D.gold}" stroke-width="1"/>
<g clip-path="url(#${id}c)"><path d="${shape(0)}" fill="url(#${id})"/><path d="${shape(0)}" fill="url(#${id}s)"/>${inside}</g>
<path d="${shape(0)}" fill="none" stroke="url(#gl-g)" stroke-width="2.2"/>`;
}

/* The velvet field her name rests on, right across the seam. */
function field(p: Plan, g = 0): string {
  const a = 134 + g;
  const b = 82 * p.f + g;
  const y = p.mid;
  return `M${n(CX - a)} ${n(y)}Q${n(CX - a + 10)} ${n(y - b * 0.34)} ${n(CX - a * 0.72)} ${n(y - b * 0.42)}Q${n(CX - a * 0.62)} ${n(y - b * 0.86)} ${n(CX - a * 0.3)} ${n(y - b * 0.84)}Q${n(CX - a * 0.1)} ${n(y - b * 0.86)} ${CX} ${n(y - b * 1.06)}Q${n(CX + a * 0.1)} ${n(y - b * 0.86)} ${n(CX + a * 0.3)} ${n(y - b * 0.84)}Q${n(CX + a * 0.62)} ${n(y - b * 0.86)} ${n(CX + a * 0.72)} ${n(y - b * 0.42)}Q${n(CX + a - 10)} ${n(y - b * 0.34)} ${n(CX + a)} ${n(y)}Q${n(CX + a - 10)} ${n(y + b * 0.34)} ${n(CX + a * 0.72)} ${n(y + b * 0.42)}Q${n(CX + a * 0.62)} ${n(y + b * 0.86)} ${n(CX + a * 0.3)} ${n(y + b * 0.84)}Q${n(CX + a * 0.1)} ${n(y + b * 0.86)} ${CX} ${n(y + b * 1.06)}Q${n(CX - a * 0.1)} ${n(y + b * 0.86)} ${n(CX - a * 0.3)} ${n(y + b * 0.84)}Q${n(CX - a * 0.62)} ${n(y + b * 0.86)} ${n(CX - a * 0.72)} ${n(y + b * 0.42)}Q${n(CX - a + 10)} ${n(y + b * 0.34)} ${n(CX - a)} ${n(y)}z`;
}

/*
  One leaf, drawn in the whole screen's space so the two always meet; the
  screen crops each to its half. `looks`: the enamels above and below.
*/
export function leafOf(w: number, h: number, side: "left" | "right", looks: readonly (PrivateKey | null)[]): string {
  const p = plan(w, h);
  const { f, spring, foot, row, top1, mid, top2, kick, apex } = p;
  const L = side === "left";
  const x0 = L ? LEFT : CX;
  const wide = CX - LEFT;
  const px = x0 + (L ? 17 : 13);
  const pw = wide - 30;
  const m = (x: number) => (L ? x : 393 - x);
  const rail = (y: number) => `<path d="M${x0} ${n(y)}h${wide}" stroke="${D.goldDeep}" stroke-width="3"/><path d="M${x0} ${n(y - 0.6)}h${wide}" stroke="url(#gl-g)" stroke-width="1.4"/>`;
  const ring = m(CX - 11);
  const a = arch(p);
  const jali = lattice(p);
  return `<defs>
<linearGradient id="gl-g" x1="${LEFT}" y1="${n(apex)}" x2="${RIGHT}" y2="${n(foot)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${D.goldPale}"/><stop offset="0.3" stop-color="${D.gold}"/><stop offset="0.5" stop-color="${D.goldPale}"/><stop offset="0.72" stop-color="${D.goldDeep}"/><stop offset="1" stop-color="${D.gold}"/></linearGradient>
<linearGradient id="gl-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${D.wood}"/><stop offset="0.55" stop-color="${D.woodMid}"/><stop offset="1" stop-color="${D.woodDeep}"/></linearGradient>
<radialGradient id="gl-l" cx="${CX}" cy="${n(spring - 8)}" r="190" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${D.goldPale}"/><stop offset="0.4" stop-color="${D.lamp}"/><stop offset="1" stop-color="${D.lampDeep}"/></radialGradient>
<radialGradient id="gl-v" cx="${CX}" cy="${n(mid)}" r="135" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${D.velvetLit}"/><stop offset="1" stop-color="${D.velvet}"/></radialGradient>
<clipPath id="gl-a"><path d="${a}"/></clipPath></defs>
<g transform="scale(${p.u})"><g clip-path="url(#gl-a)">
<path d="M0 0H393V${n(foot)}H0z" fill="url(#gl-w)"/>
<path d="M0 ${n(apex - 20)}H393V${n(spring)}H0z" fill="url(#gl-l)"/>
<path d="${jali}" fill="none" stroke="${D.woodDeep}" stroke-width="4.6"/>
<path d="${jali}" fill="none" stroke="${D.gold}" stroke-width="1"/>
<path d="${a}" fill="none" stroke="${D.woodDeep}" stroke-width="20"/>
${rail(spring)}
${enamel(`gl-${side}1`, looks[0] ?? null, px, top1 + 10 * f, pw, row - 14 * f)}
<path d="${field(p)}" fill="url(#gl-v)" stroke="url(#gl-g)" stroke-width="3"/>
${enamel(`gl-${side}2`, looks[1] ?? null, px, top2 + 10 * f, pw, row - 14 * f)}
${rail(kick)}
<path d="M${n(x0)} ${n(kick + 2)}h${wide}V${n(foot)}h${-wide}z" fill="${D.velvet}" opacity="0.55"/>
<path d="M${n(L ? x0 : RIGHT)} ${n(spring)}v${n(foot - spring)}" stroke="url(#gl-g)" stroke-width="5"/>
</g>
<path d="M${CX} ${n(apex)}V${n(foot)}" stroke="${D.woodDeep}" stroke-width="3"/>
<path d="M${n(m(CX - 2))} ${n(apex + 6)}V${n(foot)}" stroke="${D.gold}" stroke-width="1"/>
<circle cx="${n(ring)}" cy="${n(kick + 0.4)}" r="4.4" fill="url(#gl-g)"/><path d="M${n(ring)} ${n(kick + 2)}a7 8.4 0 1 0 0.1 0z" fill="none" stroke="url(#gl-g)" stroke-width="2.2"/>
</g>`;
}

/* A paper lantern, lit from inside, in a box s wide and 1.3 s tall. */
export function skyLantern(s: number, k: number): string {
  const id = `gd-l${k}`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${D.lampDeep}"/><stop offset="0.6" stop-color="${D.lamp}"/><stop offset="1" stop-color="${D.goldPale}"/></linearGradient><radialGradient id="${id}h" cx="0.5" cy="0.55" r="0.5"><stop offset="0" stop-color="${D.lamp}" stop-opacity="0.55"/><stop offset="1" stop-color="${D.ember}" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="${n(s / 2)}" cy="${n(s * 0.68)}" rx="${n(s / 2)}" ry="${n(s * 0.62)}" fill="url(#${id}h)"/>
<path d="M${n(s * 0.34)} ${n(s * 0.98)}C${n(s * 0.27)} ${n(s * 0.7)} ${n(s * 0.24)} ${n(s * 0.36)} ${n(s * 0.5)} ${n(s * 0.34)}C${n(s * 0.76)} ${n(s * 0.36)} ${n(s * 0.73)} ${n(s * 0.7)} ${n(s * 0.66)} ${n(s * 0.98)}z" fill="url(#${id})"/>
<path d="M${n(s * 0.42)} ${n(s * 0.97)}Q${n(s * 0.36)} ${n(s * 0.55)} ${n(s * 0.47)} ${n(s * 0.35)}M${n(s * 0.58)} ${n(s * 0.97)}Q${n(s * 0.64)} ${n(s * 0.55)} ${n(s * 0.53)} ${n(s * 0.35)}" stroke="${D.lampDeep}" stroke-width="0.6" fill="none" opacity="0.7"/>
<ellipse cx="${n(s / 2)}" cy="${n(s * 0.98)}" rx="${n(s * 0.16)}" ry="${n(s * 0.035)}" fill="${D.paper}"/>`;
}

/* A dhow under sail with a lamp at its mast, in a box s by s. */
export function dhow(s: number): string {
  const q = (x: number, y: number) => `${n(x * s)} ${n(y * s)}`;
  return `<path d="M${q(0.44, 0.08)}Q${q(0.86, 0.34)} ${q(0.82, 0.74)}L${q(0.45, 0.76)}z" fill="${D.paper}"/><path d="M${q(0.4, 0.24)}Q${q(0.1, 0.5)} ${q(0.12, 0.74)}L${q(0.41, 0.76)}z" fill="${D.gold}"/><path d="M${q(0.425, 0.05)}V${n(s * 0.8)}" stroke="${D.ink}" stroke-width="${n(s * 0.022)}"/><path d="M${q(0.02, 0.76)}Q${q(0.5, 0.88)} ${q(0.98, 0.72)}Q${q(0.92, 0.94)} ${q(0.74, 0.95)}H${n(s * 0.24)}Q${q(0.08, 0.93)} ${q(0.02, 0.76)}z" fill="${D.ink}"/><path d="M${q(0.05, 0.79)}Q${q(0.5, 0.91)} ${q(0.96, 0.75)}" stroke="${D.gold}" stroke-width="${n(s * 0.018)}" fill="none"/><circle cx="${n(s * 0.9)}" cy="${n(s * 0.68)}" r="${n(s * 0.12)}" fill="${D.lamp}" opacity="0.35"/><circle cx="${n(s * 0.9)}" cy="${n(s * 0.68)}" r="${n(s * 0.035)}" fill="${D.goldPale}"/>`;
}
