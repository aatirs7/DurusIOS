import { SCENE_ART } from "../../theme/tokens";

/*
  Winter palace: the still scenery, as SVG markup for a w by h window. Pure:
  no React, no colours of its own (SCENE_ART.winter in theme/tokens).

  Back to front: a pale sun in the top corner, two soft ranges of far hills,
  the rise, the palace on it (wide and low, silver walls, ice blue domes and
  slender towers, warm windows), a breath of mist at its foot, then nearer
  snow slopes with a few laden pines at the sides. Everything keeps below 55%
  of the height but the corner light.
*/
const C = SCENE_ART.winter;

const n = (v: number) => String(Math.round(v * 10) / 10);

/* Where the palace stands: its unit (a hundredth of its width), its middle and the line of its foot. */
export function layout(w: number, h: number) {
  const u = Math.min((w * 0.78) / 100, (h * 0.17) / 45);
  return { u, cx: w / 2, by: h * 0.775 };
}

type Win = { x: number; y: number; w: number; h: number };

/* The lit windows, in palace units: x from the middle, y up from the foot (the sill), width and height. */
function panes(): Win[] {
  const out: Win[] = [];
  /* The long wings: an arcade of seven a side. */
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) out.push({ x: s * (14.2 + i * 3.5), y: 5.4, w: 1.5, h: 3.6 });
  /* The end pavilions. */
  for (const s of [-1, 1]) out.push({ x: s * 43, y: 6.2, w: 2.2, h: 6 });
  /* The upper floor: five a side. */
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) out.push({ x: s * (13.4 + i * 3.4), y: 14.2, w: 1.4, h: 3.4 });
  /* The hall: the great door and two tall lights. */
  out.push({ x: 0, y: 3, w: 5.2, h: 9.5 });
  for (const s of [-1, 1]) out.push({ x: s * 6.6, y: 15, w: 1.9, h: 6 });
  out.push({ x: 0, y: 17.5, w: 2.2, h: 4.6 });
  /* One small light high in each tower. */
  for (const s of [-1, 1]) {
    out.push({ x: s * 20, y: 25.5, w: 1.1, h: 2.6 });
    out.push({ x: s * 32, y: 19.5, w: 1, h: 2.3 });
  }
  return out;
}

/* An arched opening: straight sides and a round head. */
function arch(x: number, sill: number, ww: number, wh: number): string {
  const r = ww / 2;
  return `M${n(x - r)} ${n(sill)}V${n(sill - wh + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(sill - wh + r)}V${n(sill)}Z`;
}

function palace(w: number, h: number): string {
  const { u, cx, by } = layout(w, h);
  const X = (x: number) => cx + x * u;
  const Y = (y: number) => by - y * u;
  const parts: string[] = [];

  /* A wall from x0 to x1, standing from y0 to y1, with snow lying along its top. */
  const block = (x0: number, x1: number, y0: number, y1: number, lip = 0.5) => {
    parts.push(`<rect x="${n(X(x0))}" y="${n(Y(y1))}" width="${n((x1 - x0) * u)}" height="${n((y1 - y0) * u)}" fill="url(#winterWall)"/>`);
    parts.push(`<rect x="${n(X(x0 - lip))}" y="${n(Y(y1 + 0.75))}" width="${n((x1 - x0 + lip * 2) * u)}" height="${n(0.95 * u)}" rx="${n(0.45 * u)}" fill="${C.snow}"/>`);
    parts.push(`<rect x="${n(X(x0))}" y="${n(Y(y1 - 0.2))}" width="${n((x1 - x0) * u)}" height="${n(0.5 * u)}" fill="${C.shade}" opacity="0.5"/>`);
  };

  /* A slender pointed roof, its sides drawn in a little, snow down its lit side. */
  const spire = (x: number, y0: number, hw: number, hh: number) => {
    const l = X(x - hw);
    const r = X(x + hw);
    const m = X(x);
    const b = Y(y0);
    const t = Y(y0 + hh);
    parts.push(`<path d="M${n(l)} ${n(b)}Q${n(X(x - hw * 0.42))} ${n(Y(y0 + hh * 0.42))} ${n(m)} ${n(t)}Q${n(X(x + hw * 0.42))} ${n(Y(y0 + hh * 0.42))} ${n(r)} ${n(b)}Z" fill="url(#winterRoof)"/>`);
    parts.push(`<path d="M${n(l)} ${n(b)}Q${n(X(x - hw * 0.42))} ${n(Y(y0 + hh * 0.42))} ${n(m)} ${n(t)}Q${n(X(x - hw * 0.05))} ${n(Y(y0 + hh * 0.5))} ${n(X(x - hw * 0.3))} ${n(b)}Z" fill="${C.snow}" opacity="0.9"/>`);
    parts.push(`<path d="M${n(m)} ${n(t + 0.4 * u)}V${n(t - 2.2 * u)}" stroke="${C.silver}" stroke-width="${n(0.35 * u)}" stroke-linecap="round"/>`);
    parts.push(`<rect x="${n(X(x - hw - 0.5))}" y="${n(b - 0.5 * u)}" width="${n((hw * 2 + 1) * u)}" height="${n(0.9 * u)}" rx="${n(0.4 * u)}" fill="${C.snow}"/>`);
  };

  /* A dome, full at the shoulder and drawn up to a point, with a cap of snow and a plain finial. */
  const dome = (x: number, y0: number, r: number) => {
    const b = Y(y0);
    const top = Y(y0 + r * 1.78);
    const side = (s: number) => `C${n(X(x + s * r * 1.22))} ${n(Y(y0 + r * 0.72))} ${n(X(x + s * r * 0.5))} ${n(Y(y0 + r * 1.22))} ${n(X(x))} ${n(top)}`;
    const back = (s: number) => `C${n(X(x + s * r * 0.5))} ${n(Y(y0 + r * 1.22))} ${n(X(x + s * r * 1.22))} ${n(Y(y0 + r * 0.72))} ${n(X(x + s * r * 0.84))} ${n(b)}`;
    parts.push(`<path d="M${n(X(x - r * 0.84))} ${n(b)}${side(-1)}${back(1)}Z" fill="url(#winterRoof)"/>`);
    /* Snow on the crown, heavier on the lit side, its lower edge in soft scallops. */
    parts.push(
      `<path d="M${n(X(x))} ${n(top)}C${n(X(x - r * 0.42))} ${n(Y(y0 + r * 1.3))} ${n(X(x - r * 0.86))} ${n(Y(y0 + r * 1.06))} ${n(X(x - r * 0.98))} ${n(Y(y0 + r * 0.62))}` +
        `Q${n(X(x - r * 0.62))} ${n(Y(y0 + r * 0.95))} ${n(X(x - r * 0.34))} ${n(Y(y0 + r * 0.84))}Q${n(X(x - r * 0.06))} ${n(Y(y0 + r * 1.2))} ${n(X(x + r * 0.2))} ${n(Y(y0 + r * 1.06))}` +
        `Q${n(X(x + r * 0.38))} ${n(Y(y0 + r * 1.3))} ${n(X(x + r * 0.5))} ${n(Y(y0 + r * 1.2))}Q${n(X(x + r * 0.26))} ${n(Y(y0 + r * 1.46))} ${n(X(x))} ${n(top)}Z" fill="${C.snow}" opacity="0.94"/>`,
    );
    parts.push(`<path d="M${n(X(x))} ${n(top + 0.3 * u)}V${n(top - r * 0.46 * u)}" stroke="${C.silver}" stroke-width="${n(Math.max(0.3, r * 0.07) * u)}" stroke-linecap="round"/>`);
    parts.push(`<circle cx="${n(X(x))}" cy="${n(top - r * 0.2 * u)}" r="${n(Math.max(0.36, r * 0.09) * u)}" fill="${C.silver}"/>`);
    parts.push(`<rect x="${n(X(x - r * 0.84 - 0.5))}" y="${n(b - 0.45 * u)}" width="${n((r * 1.68 + 1) * u)}" height="${n(0.9 * u)}" rx="${n(0.4 * u)}" fill="${C.snow}"/>`);
  };

  /* The terrace it stands on. */
  block(-50, 50, 0, 3, 0.6);
  /* The long wings. */
  block(-46.5, 46.5, 3, 12);
  /* The end pavilions and their small domes. */
  for (const s of [-1, 1]) {
    block(s * 43 - 4.4, s * 43 + 4.4, 3, 16.5);
    dome(s * 43, 16.9, 4.3);
  }
  /* The outer towers. */
  for (const s of [-1, 1]) {
    block(s * 32 - 1.5, s * 32 + 1.5, 12, 25, 0.7);
    spire(s * 32, 25.6, 2.3, 7.4);
  }
  /* The upper floor. */
  block(-27, 27, 12, 20);
  /* The tall towers, a gallery near the top of each. */
  for (const s of [-1, 1]) {
    block(s * 20 - 1.7, s * 20 + 1.7, 20, 32.5, 0.9);
    spire(s * 20, 33.1, 2.6, 9.6);
  }
  /* The hall, its turrets, the drum and the great dome. */
  block(-10.5, 10.5, 3, 24.5, 0.7);
  for (const s of [-1, 1]) {
    block(s * 10.4 - 1.25, s * 10.4 + 1.25, 24.5, 29.4, 0.5);
    dome(s * 10.4, 29.8, 1.75);
  }
  block(-6.9, 6.9, 24.5, 27.2, 0.6);
  dome(0, 27.6, 7.7);

  /* The windows, warm against the cold stone, each with a pale surround. */
  const win = panes()
    .map((p) => {
      const outer = arch(X(p.x), Y(p.y - 0.3), (p.w + 0.9) * u, (p.h + 0.75) * u);
      const inner = arch(X(p.x), Y(p.y), p.w * u, p.h * u);
      return `<path d="${outer}" fill="${C.shade}" opacity="0.75"/><path d="${inner}" fill="${C.window}"/>`;
    })
    .join("");

  return parts.join("") + win;
}

/* The windows brightened: a soft halo and a lighter pane over each. The scene lays this over the scenery and fades it. */
export function glow(w: number, h: number): string {
  const { u, cx, by } = layout(w, h);
  const defs = `<defs><radialGradient id="winterGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.glow}" stop-opacity="0.85"/><stop offset="0.45" stop-color="${C.glow}" stop-opacity="0.3"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient></defs>`;
  const body = panes()
    .map((p) => {
      const x = cx + p.x * u;
      const sill = by - p.y * u;
      const r = Math.max(p.w, p.h * 0.62) * u * 1.9;
      return `<circle cx="${n(x)}" cy="${n(sill - (p.h * u) / 2)}" r="${n(r)}" fill="url(#winterGlow)"/><path d="${arch(x, sill, p.w * u, p.h * u)}" fill="${C.glow}"/>`;
    })
    .join("");
  return defs + body;
}

/* A soft ridge across the window: sample the crest and close it down to the foot of the screen. */
function ridge(w: number, h: number, crest: (t: number) => number): string {
  const steps = 48;
  const pts = Array.from({ length: steps + 1 }, (_, i) => `${n((w * i) / steps)} ${n(crest(i / steps) * h)}`);
  return `M${pts.join("L")}L${n(w)} ${n(h)}L0 ${n(h)}Z`;
}

/* A snow slope: bright along its crest, falling into cold shade a little way down, so the slope in front reads against it. */
function slope(id: string, w: number, h: number, crest: (t: number) => number, depth: number, opacity = 1): string {
  let top = 1;
  for (let i = 0; i <= 24; i++) top = Math.min(top, crest(i / 24));
  return (
    `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(top * h)}" x2="0" y2="${n((top + depth) * h)}">` +
    `<stop offset="0" stop-color="${C.snow}"/><stop offset="0.22" stop-color="${C.near}"/><stop offset="0.62" stop-color="${C.hill}"/><stop offset="1" stop-color="${C.drift}"/></linearGradient></defs>` +
    `<path d="${ridge(w, h, crest)}" fill="url(#${id})" opacity="${opacity}"/>`
  );
}

/* A snow laden pine: tiers of drooping boughs, a drift lying on each. */
function pine(x: number, base: number, tall: number, depth: 0 | 1 | 2): string {
  /* How far off it stands: 0 pale in the distance, 1 between, 2 near. No group opacity, so tiers never show through each other. */
  const dark = depth === 0 ? C.pineFar : depth === 1 ? C.pine : C.pineDeep;
  const lit = depth === 0 ? C.pineFar : C.pine;
  const tiers = 6;
  const wide = tall * 0.21;
  const top = base - tall;
  let out = `<rect x="${n(x - tall * 0.016)}" y="${n(base - tall * 0.12)}" width="${n(tall * 0.032)}" height="${n(tall * 0.12)}" fill="${dark}"/>`;
  for (let i = tiers - 1; i >= 0; i--) {
    const a = top + tall * 0.8 * (i / tiers);
    const b = top + tall * 0.93 * ((i + 1.25) / (tiers + 0.25));
    const d = b - a;
    const hw = wide * Math.pow((i + 1) / tiers, 0.85);
    out +=
      `<path d="M${n(x)} ${n(a)}Q${n(x - hw * 0.42)} ${n(a + d * 0.56)} ${n(x - hw)} ${n(b)}Q${n(x - hw * 0.45)} ${n(b - d * 0.16)} ${n(x)} ${n(b + d * 0.06)}Q${n(x + hw * 0.45)} ${n(b - d * 0.16)} ${n(x + hw)} ${n(b)}Q${n(x + hw * 0.42)} ${n(a + d * 0.56)} ${n(x)} ${n(a)}Z" fill="${i % 2 ? lit : dark}"/>` +
      `<path d="M${n(x)} ${n(a)}Q${n(x - hw * 0.44)} ${n(a + d * 0.52)} ${n(x - hw * 0.8)} ${n(b - d * 0.2)}Q${n(x - hw * 0.44)} ${n(b - d * 0.52)} ${n(x - hw * 0.16)} ${n(b - d * 0.44)}Q${n(x + hw * 0.08)} ${n(b - d * 0.66)} ${n(x + hw * 0.36)} ${n(b - d * 0.5)}Q${n(x + hw * 0.16)} ${n(a + d * 0.4)} ${n(x)} ${n(a)}Z" fill="${C.snow}" opacity="0.95"/>`;
  }
  return out;
}

export function scenery(w: number, h: number): string {
  const { u, cx, by } = layout(w, h);
  const foot = by / h;
  const sin = Math.sin;

  const defs =
    `<defs>` +
    `<radialGradient id="winterSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.snow}" stop-opacity="0.95"/><stop offset="0.16" stop-color="${C.snow}" stop-opacity="0.6"/><stop offset="0.5" stop-color="${C.snow}" stop-opacity="0.2"/><stop offset="1" stop-color="${C.snow}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="winterAura" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.snow}" stop-opacity="0.75"/><stop offset="1" stop-color="${C.snow}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="winterFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.far}"/><stop offset="0.38" stop-color="${C.hill}"/><stop offset="1" stop-color="${C.hill}"/></linearGradient>` +
    `<linearGradient id="winterWall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.wall}"/><stop offset="0.5" stop-color="${C.wall}"/><stop offset="1" stop-color="${C.shade}"/></linearGradient>` +
    `<linearGradient id="winterRoof" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.ice}"/><stop offset="0.45" stop-color="${C.roof}"/><stop offset="1" stop-color="${C.roofDeep}"/></linearGradient>` +
    `<linearGradient id="winterMist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.near}" stop-opacity="0"/><stop offset="1" stop-color="${C.near}" stop-opacity="0.8"/></linearGradient>` +
    `</defs>`;

  /* The pale sun in the top corner, and two thin veils of cloud beside it. */
  const sunR = w * 0.5;
  const sky =
    `<circle cx="${n(w * 0.14)}" cy="${n(h * 0.045)}" r="${n(sunR)}" fill="url(#winterSun)"/>` +
    `<ellipse cx="${n(w * 0.9)}" cy="${n(h * 0.075)}" rx="${n(w * 0.34)}" ry="${n(h * 0.012)}" fill="${C.snow}" opacity="0.32"/>` +
    `<ellipse cx="${n(w * 0.98)}" cy="${n(h * 0.1)}" rx="${n(w * 0.26)}" ry="${n(h * 0.009)}" fill="${C.snow}" opacity="0.26"/>` +
    `<ellipse cx="${n(w * 0.05)}" cy="${n(h * 0.118)}" rx="${n(w * 0.22)}" ry="${n(h * 0.008)}" fill="${C.snow}" opacity="0.3"/>`;

  /* Far hills: two soft ranges, paler toward their feet. */
  const far1 = ridge(w, h, (t) => 0.6 - 0.036 * sin(t * 3.1 + 0.1) - 0.014 * sin(t * 8.3 + 1.2) - 0.006 * sin(t * 17 + 0.4));
  const far2 = ridge(w, h, (t) => 0.652 - 0.022 * sin(t * 4.2 + 2.6) - 0.012 * sin(t * 9.7 + 0.3) - 0.004 * sin(t * 21));
  const far = `<path d="${far1}" fill="url(#winterFar)" opacity="0.75"/><path d="${far2}" fill="url(#winterFar)" opacity="0.85"/>`;

  /* A soft light in the air behind the palace, so it stands clear of the hills. */
  const aura = `<ellipse cx="${n(cx)}" cy="${n(by - 20 * u)}" rx="${n(62 * u)}" ry="${n(30 * u)}" fill="url(#winterAura)" opacity="0.3"/>`;

  /* The rise the palace stands on. */
  const riseCrest = (t: number) => foot - 0.004 + 0.05 * Math.pow(Math.abs(t - 0.5) * 2, 2.2) + 0.003 * sin(t * 14);
  const rise = slope("winterRise", w, h, riseCrest, 0.11);

  /* Small far pines along the shoulders of the rise. */
  let small = "";
  [0.06, 0.115, 0.15, 0.21, 0.8, 0.84, 0.9, 0.955].forEach((t, i) => {
    small += pine(t * w, riseCrest(t) * h + h * 0.006, h * (0.034 + ((i * 7) % 4) * 0.006), 0);
  });

  /* Mist lying at the palace's foot. */
  const mist = `<rect x="0" y="${n(by - 5 * u)}" width="${n(w)}" height="${n(6 * u)}" fill="url(#winterMist)"/>`;

  /* Nearer slopes, one from each side, and the snow at the very front. */
  const slopes =
    slope("winterRight", w, h, (t) => 0.808 + 0.062 * (1 - Math.exp(-(1 - t) * 2.2)) + 0.004 * sin(t * 7 + 2), 0.1) +
    pine(w * 0.835, h * 0.862, h * 0.1, 1) +
    slope("winterLeft", w, h, (t) => 0.8 + 0.085 * (1 - Math.exp(-t * 2.4)) + 0.004 * sin(t * 9), 0.1) +
    pine(w * 0.2, h * 0.852, h * 0.115, 1) +
    pine(w * 0.945, h * 0.905, h * 0.215, 2) +
    pine(w * 0.065, h * 0.9, h * 0.195, 2) +
    slope("winterFront", w, h, (t) => 0.9 - 0.012 * sin(t * 3.4 + 0.5) - 0.004 * sin(t * 9 + 1), 0.12) +
    pine(w * -0.02, h * 0.93, h * 0.13, 2) +
    pine(w * 1.03, h * 0.935, h * 0.12, 2);

  return defs + sky + far + aura + rise + small + palace(w, h) + mist + slopes;
}
