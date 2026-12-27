import { GIFT_DOOR as D, GIFT_GARDEN as G, SCENE_ART } from "../../theme/tokens";

import { treeAt } from "../../scenes/art/cherry";
import { castleAt } from "../../scenes/art/princess";
import { hedge } from "../../scenes/art/rose";
import { leafOf, plan, surround } from "./door";
import { bloom, leaf, pathX, shades, skyline, type Tone } from "./garden";

/*
  The walk from the garden to the castle (owner, 27 Dec: "look more like we
  actually went all the way to the doors of the castle"). The castle at the
  end of the path is drawn once, as large as it is when she stands before
  it, with her own door in its gatehouse, and shown small. Coming closer is
  then only that drawing growing about the point the path runs to, until the
  door in it is the size of the screen and the real one is there.

  Pure markup and numbers; Garden.tsx does the moving.
*/
const n = (v: number) => String(Math.round(v * 10) / 10);
const A = SCENE_ART.princess;
/* The castle's own units across its gatehouse, which is the screen's width once she is there; and where the gate is from the castle's middle. */
const GATE = 17;
const OFF = 2;

/* How far there is to go: the castle's size at first (1 is standing at the door), and the point it grows from. */
export function approach(w: number, h: number): { s0: number; zoom: number; fx: number; fy: number } {
  const s = Math.min(w / 393, h / 760);
  const s0 = (0.98 * s * GATE) / w;
  const p = plan(w, h);
  return { s0, zoom: 1 / s0, fx: (pathX(w) + 0.98 * OFF * s - (s0 * w) / 2) / (1 - s0), fy: (skyline(h) + 3 * s - s0 * p.foot * p.u) / (1 - s0) };
}

export type Box = { x: number; y: number; w: number; h: number };
/* The whole castle, and the part of it round the gate, which is shown from nearer by. In the door's own space. */
export function views(w: number, h: number): { all: Box; near: Box } {
  const k = w / GATE;
  const foot = plan(w, h).foot * plan(w, h).u;
  const top = foot - 121 * k;
  return { all: { x: w / 2 - 52 * k, y: top, w: 104 * k, h: h + 8 - top }, near: { x: -1.15 * w, y: -1.15 * h, w: 3.3 * w, h: 2.15 * h + 8 } };
}

/*
  A cushion of flowers growing out of the ground, its foot at (x, y), about
  2.4 r wide and 1.5 r high: leaves round the edge, small blooms at the back
  and large ones in front.
*/
const MIX: readonly (readonly [Parameters<typeof bloom>[1], Tone])[] = [["peony", "pink"], ["daisy", "cream"], ["cosmos", "lilac"], ["cosmos", "coral"], ["blossom", "butter"], ["peony", "blush"], ["cosmos", "pink"], ["blossom", "sky"]];
const HEADS: readonly (readonly [number, number, number])[] = [[-0.5, -1.02, 0.2], [0.12, -1.16, 0.22], [0.62, -0.94, 0.2], [-0.84, -0.62, 0.23], [-0.2, -0.76, 0.27], [0.4, -0.66, 0.26], [0.92, -0.5, 0.2], [-0.52, -0.32, 0.3], [0.1, -0.28, 0.32], [0.68, -0.24, 0.26], [-0.98, -0.2, 0.2]];
function clump(id: string, x: number, y: number, r: number, seed: number): string {
  let m = `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * 1.35)}" ry="${n(r * 0.2)}" fill="${G.shadow}" opacity="0.18"/>`;
  for (let i = 0; i < 9; i++) {
    const a = -84 + i * 21;
    m += leaf(id, x + (a / 84) * r * 0.75, y + r * 0.04, r * (0.72 + 0.5 * Math.cos((a * Math.PI) / 180) + ((i * 7 + seed) % 4) * 0.06), a * 0.72);
  }
  HEADS.forEach(([dx, dy, s], i) => {
    const [kind, tone] = MIX[(i * 3 + seed) % MIX.length];
    m += bloom(id, kind, x + dx * r, y + dy * r, s * r, tone, i + seed);
  });
  return m;
}

/* A slim turret beside the gate, its middle at x. */
function turret(x: number, wide: number, top: number, foot: number, roof: number): string {
  const e = wide * 0.66;
  return `<rect x="${n(x - wide / 2)}" y="${n(top)}" width="${n(wide)}" height="${n(foot - top)}" fill="url(#gcw)"/>
<rect x="${n(x - wide / 2)}" y="${n(top + 14)}" width="${n(wide)}" height="7" fill="${A.shade}" opacity="0.7"/><rect x="${n(x - wide * 0.58)}" y="${n(top - 4)}" width="${n(wide * 1.16)}" height="18" rx="4" fill="url(#gcw)"/>
<path d="M${n(x - e)} ${n(top)}Q${n(x - wide * 0.2)} ${n(top - roof * 0.42)} ${n(x)} ${n(top - roof)}Q${n(x + wide * 0.2)} ${n(top - roof * 0.42)} ${n(x + e)} ${n(top)}Q${n(x)} ${n(top + 9)} ${n(x - e)} ${n(top)}z" fill="url(#gcr)"/>
<path d="M${n(x)} ${n(top - roof + 6)}v-26" stroke="${D.gold}" stroke-width="3" stroke-linecap="round"/><circle cx="${n(x)}" cy="${n(top - roof)}" r="6" fill="${D.gold}"/>`;
}

/* A lantern on a bracket, lit. */
const lamp = (x: number, y: number) =>
  `<circle cx="${n(x)}" cy="${n(y + 24)}" r="62" fill="url(#gcl)"/><path d="M${n(x)} ${n(y - 14)}v14" stroke="${D.goldDeep}" stroke-width="3"/><path d="M${n(x - 12)} ${n(y + 4)}L${n(x)} ${n(y - 6)}L${n(x + 12)} ${n(y + 4)}L${n(x + 9)} ${n(y + 42)}H${n(x - 9)}z" fill="${D.goldPale}" stroke="${D.goldDeep}" stroke-width="2.4"/><path d="M${n(x - 14)} ${n(y + 4)}h28" stroke="${D.gold}" stroke-width="4" stroke-linecap="round"/>`;

/* The castle, in the space of the screen as it is when she stands at the door: the door fills 0 to w and 0 to h, and the rest goes on beyond it. `name` is the drawing of her name, and where it sits on the door. */
export type OnDoor = Box & { d: string; of: number };
export function castleFront(w: number, h: number, looks: Parameters<typeof leafOf>[3], name?: OnDoor): string {
  const p = plan(w, h);
  const k = w / GATE;
  const foot = p.foot * p.u;
  const tw = 2.5 * k;
  const half = (side: "left" | "right") => `<g clip-path="url(#gch${side[0]})">${leafOf(w, h, side, side === "left" ? [looks[0] ?? null, looks[2] ?? null] : [looks[1] ?? null, looks[3] ?? null]).replaceAll("gl-", `gc${side[0]}-`)}</g>`;
  const roses = hedge(
    [
      { x: -0.92 * w, foot: h + 6, w: 0.62 * w, h: 0.36 * h, roses: 9, tone: 1 },
      { x: 1.92 * w, foot: h + 6, w: 0.62 * w, h: 0.36 * h, roses: 9, tone: 0 },
      { x: -0.48 * w, foot: h + 8, w: 0.62 * w, h: 0.5 * h, roses: 12, tone: 2 },
      { x: 1.48 * w, foot: h + 8, w: 0.62 * w, h: 0.5 * h, roses: 12, tone: 1 },
    ],
    p.u * 1.5,
    0,
  );
  /* Flowers along the foot of the bushes, both sides of the steps. */
  const beds = [0.38, 0.8].map((q, i) => clump("gcf", -q * w, h + 4, w * 0.17, i) + clump("gcf", w + q * w, h + 4, w * 0.17, i + 4)).join("");
  return `<defs>${shades("gcf")}
<linearGradient id="gcw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${A.wall}"/><stop offset="0.45" stop-color="${A.wall}"/><stop offset="1" stop-color="${A.shade}"/></linearGradient>
<linearGradient id="gcr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${A.roof}"/><stop offset="0.45" stop-color="${A.roof}"/><stop offset="1" stop-color="${A.roofDeep}"/></linearGradient>
<radialGradient id="gcl"><stop offset="0" stop-color="${D.lamp}" stop-opacity="0.75"/><stop offset="1" stop-color="${D.lamp}" stop-opacity="0"/></radialGradient>
<clipPath id="gchl"><path d="M0 0H${n(w / 2)}V${n(h)}H0z"/></clipPath><clipPath id="gchr"><path d="M${n(w / 2)} 0H${n(w)}V${n(h)}H${n(w / 2)}z"/></clipPath></defs>
${castleAt(w / 2 - OFF * k, foot, k)}
<path d="M${n(-1.4 * k)} 2L${n(w / 2)} ${n(-9.5 * k)}L${n(w + 1.4 * k)} 2z" fill="url(#gcr)"/><path d="M${n(-1.4 * k)} 2L${n(w / 2)} ${n(-9.5 * k)}L${n(w + 1.4 * k)} 2" fill="none" stroke="${D.gold}" stroke-width="7" stroke-linejoin="round"/>
<circle cx="${n(w / 2)}" cy="${n(-3.4 * k)}" r="${n(1.5 * k)}" fill="${A.window}" stroke="${D.gold}" stroke-width="6"/><path d="M${n(w / 2 - 1.5 * k)} ${n(-3.4 * k)}h${n(3 * k)}M${n(w / 2)} ${n(-4.9 * k)}v${n(3 * k)}" stroke="${D.gold}" stroke-width="3.4"/>
<path d="M${n(w / 2)} ${n(-9.4 * k)}v-34" stroke="${D.gold}" stroke-width="4" stroke-linecap="round"/><circle cx="${n(w / 2)}" cy="${n(-9.5 * k)}" r="8" fill="${D.gold}"/>
${turret(-tw / 2, tw, -1.5 * k, foot, 8 * k)}${turret(w + tw / 2, tw, -1.5 * k, foot, 8 * k)}
<path d="M${n(-tw - 14)} ${n(foot)}H${n(w + tw + 14)}V${n(h + 6)}H${n(-tw - 14)}z" fill="${D.wallDeep}"/><path d="M${n(-tw - 14)} ${n(foot)}h${n(w + 2 * tw + 28)}" stroke="${D.gold}" stroke-width="6"/>
${lamp(-tw / 2, h * 0.36)}${lamp(w + tw / 2, h * 0.36)}${roses}${beds}
${half("left")}${half("right")}${surround(w, h)}${name?.d ? `<g transform="translate(${n(name.x)} ${n(name.y)}) scale(${(name.w / name.of).toFixed(4)})"><path d="${name.d}" fill="${D.goldPale}"/></g>` : ""}
<path d="M-6 0H${n(w + 6)}" stroke="${D.gold}" stroke-width="8"/>`;
}

/* What stands along the way, passed one after another. `d` is how far off, the castle being 1; x and size as they would look at the castle's distance. */
export type Post = { d: number; side: -1 | 1; kind: 0 | 1 | 2 | 3; x: number; tall: number };
export const POSTS: readonly Post[] = (
  [
    [0.93, 0, 3.1, 2.5], [0.9, 2, 1.5, 0.75], [0.85, 1, 3.4, 2.8], [0.8, 3, 1.5, 0.75], [0.74, 0, 3.5, 2.8], [0.66, 2, 1.6, 0.8], [0.56, 1, 3.8, 2.9], [0.44, 3, 1.7, 0.8],
  ] as const
).flatMap(([d, kind, x, tall], i) => ([-1, 1] as const).map((side) => ({ d: d - (side > 0 ? 0.018 : 0), side, kind: (side > 0 ? [1, 0, 3, 2][kind] : kind) as Post["kind"], x: x + (((i * 7 + (side > 0 ? 3 : 0)) % 5) - 2) * 0.12, tall })));

/* One of them by itself, its foot at the middle of the bottom of a box s by s: two blossom trees and two cushions of flowers. */
export function post(kind: Post["kind"], s: number): string {
  if (kind < 2) return treeAt(s * 0.5, s * 0.97, s * 0.8, kind ? 251 : 211, 1, 1.1);
  return `<defs>${shades(`gc${kind}`)}</defs>${clump(`gc${kind}`, s * 0.5, s * 0.95, s * 0.36, kind * 3)}`;
}

/* The garden's haze at the castle's foot. */
export function mist(w: number, h: number): string {
  const y0 = skyline(h);
  const s = Math.min(w / 393, h / 760);
  return `<defs><linearGradient id="gcm" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y0 - 26 * s)}" x2="0" y2="${n(y0 + 74 * s)}"><stop offset="0" stop-color="${G.haze}" stop-opacity="0"/><stop offset="0.42" stop-color="${G.haze}" stop-opacity="0.85"/><stop offset="1" stop-color="${G.haze}" stop-opacity="0"/></linearGradient></defs><rect y="${n(y0 - 26 * s)}" width="${w}" height="${n(100 * s)}" fill="url(#gcm)"/>`;
}
