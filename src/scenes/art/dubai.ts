import { SCENE_ART } from "../../theme/tokens";

/*
  Dubai creek: the still scenery, as SVG markup for a w by h window. Pure: no
  React, no colors of its own (SCENE_ART.dubai in theme/tokens).

  Golden hour. Back to front: a lavender sky going rose and apricot toward
  the water, a thin new moon in the top corner and lit streaks of cloud, the
  sun sinking behind the far bank. The modern skyline stands soft and hazy
  across the creek, one very tall slender needle among it, rim lit by the
  sun, its windows faint. The creek runs across the lower screen, holding
  the sky's colors, the towers' reflections and a column of gold under the
  sun. In front, the old Al Fahidi quarter: coral stone houses with square
  wind towers, a small mosque and its plain minaret, a date palm, a dhow
  moored at the quay and two lamps.

  The scene draws it in two parts, `back` and `front`, so the abra can cross
  the creek between them; `scenery` is both together.
*/
const C = SCENE_ART.dubai;

const n = (v: number) => String(Math.round(v * 10) / 10);

/* A fixed scatter in 0 to 1, the same on every run. */
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/*
  Where things stand: s is the drawing's unit (a hundredth of the width, less
  on a short wide window), the far bank's waterline, the quay's edge, the
  abra's lane, the sun, and the needle tower's foot and tip.
*/
export function layout(w: number, h: number) {
  const s = Math.min(w / 100, (h * 0.46) / 100);
  const horizon = h * 0.668;
  return {
    s,
    horizon,
    quay: h * 0.848,
    lane: h * 0.728,
    sunX: w * 0.2,
    sunY: horizon - h * 0.045,
    sunR: w * 0.07,
    needleX: w * 0.63,
    needleTop: h * 0.5,
  };
}

type Tower = { x: number; top: number; wd: number; kind: "flat" | "slant" | "point" | "step" | "mast"; far: boolean };

/* The skyline across the creek: a pale far row, then the nearer towers around the needle. */
export function towers(w: number, h: number): Tower[] {
  const { s, horizon } = layout(w, h);
  const out: Tower[] = [];
  /* The far row: low and pale, many of them. */
  for (let i = 0; i < 22; i++) {
    const x = ((i + 0.5) / 22 + (rnd(i) - 0.5) * 0.03) * w;
    out.push({ x, top: horizon - h * (0.018 + rnd(i + 40) * 0.034), wd: s * (3 + rnd(i + 80) * 4), kind: rnd(i + 120) > 0.6 ? "slant" : "flat", far: true });
  }
  /* The nearer towers: fractions of the width, height above the water as a fraction of h, width in units. */
  const near: [number, number, number, Tower["kind"]][] = [
    [0.04, 0.05, 5, "flat"],
    [0.1, 0.068, 4.2, "step"],
    [0.155, 0.042, 6, "flat"],
    [0.3, 0.083, 3.4, "point"],
    [0.345, 0.074, 3.2, "point"],
    [0.42, 0.048, 5.5, "slant"],
    [0.49, 0.062, 4, "mast"],
    [0.55, 0.045, 6.5, "flat"],
    [0.71, 0.07, 4.4, "step"],
    [0.765, 0.052, 5.6, "slant"],
    [0.83, 0.079, 3.8, "mast"],
    [0.885, 0.046, 6.2, "flat"],
    [0.95, 0.064, 4.6, "slant"],
  ];
  for (const [fx, fh, fw, kind] of near) out.push({ x: fx * w, top: horizon - fh * h, wd: fw * s, kind, far: false });
  return out;
}

/* A tower's outline, from the waterline up, by its kind of top. */
function towerPath(t: Tower, base: number, s: number): string {
  const l = t.x - t.wd / 2;
  const r = t.x + t.wd / 2;
  const T = t.top;
  switch (t.kind) {
    case "slant":
      return `M${n(l)} ${n(base)}V${n(T + t.wd * 0.5)}L${n(r)} ${n(T)}V${n(base)}Z`;
    case "point":
      /* The twin towers' sharp sloped crowns. */
      return `M${n(l)} ${n(base)}V${n(T + t.wd * 1.3)}L${n(r)} ${n(T)}V${n(base)}Z`;
    case "step": {
      const a = T + (base - T) * 0.22;
      const b = T + (base - T) * 0.08;
      return `M${n(l)} ${n(base)}V${n(a)}H${n(l + t.wd * 0.15)}V${n(b)}H${n(l + t.wd * 0.3)}V${n(T)}H${n(r - t.wd * 0.3)}V${n(b)}H${n(r - t.wd * 0.15)}V${n(a)}H${n(r)}V${n(base)}Z`;
    }
    case "mast":
      return `M${n(l)} ${n(base)}V${n(T + t.wd * 0.4)}Q${n(t.x)} ${n(T - t.wd * 0.1)} ${n(r)} ${n(T + t.wd * 0.4)}V${n(base)}ZM${n(t.x - 0.25 * s)} ${n(T + t.wd * 0.2)}L${n(t.x)} ${n(T - t.wd * 1.6)}L${n(t.x + 0.25 * s)} ${n(T + t.wd * 0.2)}Z`;
    default:
      return `M${n(l)} ${n(base)}V${n(T)}H${n(r)}V${n(base)}Z`;
  }
}

/* The needle: tiers stepping in, staggered side to side, up to a long spire. Its points from the foot up. */
function needlePath(w: number, h: number): string {
  const { s, horizon, needleX: x, needleTop } = layout(w, h);
  const H = horizon - needleTop;
  const W = 7 * s;
  /* [fraction of the height where the tier ends, half width left, half width right] */
  const tiers: [number, number, number][] = [
    [0.12, 0.5, 0.5],
    [0.22, 0.42, 0.46],
    [0.32, 0.38, 0.34],
    [0.41, 0.28, 0.32],
    [0.5, 0.26, 0.22],
    [0.58, 0.18, 0.2],
    [0.65, 0.16, 0.13],
    [0.71, 0.1, 0.11],
  ];
  const left: string[] = [];
  const right: string[] = [];
  let prevL = 0.5;
  let prevR = 0.5;
  let y0 = horizon;
  for (const [f, hl, hr] of tiers) {
    const y1 = horizon - f * H;
    left.push(`${n(x - prevL * W)} ${n(y0)}`, `${n(x - prevL * W)} ${n(y1)}`);
    right.push(`${n(x + prevR * W)} ${n(y0)}`, `${n(x + prevR * W)} ${n(y1)}`);
    prevL = hl;
    prevR = hr;
    y0 = y1;
  }
  /* The spire: from the last tier, tapering to the tip. */
  const tipL = `${n(x - prevL * W)} ${n(y0)}`;
  const tipR = `${n(x + prevR * W)} ${n(y0)}`;
  const top = `${n(x - 0.05 * s)} ${n(needleTop + 0.02 * H)}L${n(x)} ${n(needleTop)}L${n(x + 0.05 * s)} ${n(needleTop + 0.02 * H)}`;
  return `M${left.join("L")}L${tipL}L${n(x - 0.6 * s)} ${n(y0 - 0.08 * H)}L${top}L${n(x + 0.6 * s)} ${n(y0 - 0.08 * H)}L${tipR}L${right.reverse().join("L")}Z`;
}

/* The skyline's windows: small squares in rows on each nearer tower and up the needle, in five groups that the scene lights in turn. */
export function windows(w: number, h: number): { x: number; y: number; g: number; needle?: boolean }[] {
  const { s, horizon, needleX, needleTop } = layout(w, h);
  const out: { x: number; y: number; g: number; needle?: boolean }[] = [];
  let k = 0;
  towers(w, h).forEach((t, i) => {
    if (t.far) return;
    const cols = Math.max(2, Math.floor(t.wd / (1.3 * s)));
    const rows = Math.floor((horizon - t.top - t.wd * 1.3 - 3 * s) / (1.5 * s));
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        k++;
        if (rnd(k * 3 + i) < 0.62) continue;
        out.push({ x: t.x - t.wd / 2 + ((c + 0.5) * t.wd) / cols, y: t.top + t.wd * 1.3 + r * 1.5 * s, g: (i + r) % 5 });
      }
  });
  /* Up the needle, a light every so often, glittering as dusk comes on. */
  const H = horizon - needleTop;
  for (let j = 0; j < 26; j++) {
    const f = 0.06 + (j / 26) * 0.64;
    const half = 3.5 * s * (0.5 - f * 0.58);
    out.push({ x: needleX + (rnd(j + 300) - 0.5) * 2 * half * 0.8, y: horizon - f * H, g: j % 5, needle: true });
  }
  return out;
}

/* One group of the windows as a single path of small squares. */
function panes(w: number, h: number, g: number | null): string {
  const { s } = layout(w, h);
  const a = Math.max(1, 0.5 * s);
  const b = Math.max(0.9, 0.42 * s);
  return windows(w, h)
    .filter((p) => g === null || p.g === g)
    .map((p) => `M${n(p.x - a / 2)} ${n(p.y)}h${n(a)}v${n(b)}h${n(-a)}z`)
    .join("");
}

/* The windows of group g, lit: a soft warm halo and a bright pane (the needle's lights close together, so a smaller halo there). The scene lays this over the scenery and fades it. */
export function lights(w: number, h: number, g: number): string {
  const { s } = layout(w, h);
  const halo = windows(w, h)
    .filter((p) => p.g === g)
    .map((p) => `<circle cx="${n(p.x)}" cy="${n(p.y + 0.2 * s)}" r="${n((p.needle ? 0.7 : 1.5) * s)}" fill="${C.sunGlow}" opacity="${p.needle ? 0.35 : 0.28}"/>`)
    .join("");
  return halo + `<path d="${panes(w, h, g)}" fill="${C.window}"/>`;
}

/* Where the water's glints play: along the column of gold under the sun, and a few out on the creek. */
export function glints(w: number, h: number): { x: number; y: number; size: number }[] {
  const { s, horizon, quay, sunX } = layout(w, h);
  const span = quay - horizon;
  return [
    { x: sunX - 1 * s, y: horizon + span * 0.08, size: 5 * s },
    { x: sunX + 3 * s, y: horizon + span * 0.2, size: 6 * s },
    { x: sunX - 4 * s, y: horizon + span * 0.36, size: 7 * s },
    { x: sunX + 6 * s, y: horizon + span * 0.55, size: 7.5 * s },
    { x: w * 0.47, y: horizon + span * 0.14, size: 4.5 * s },
    { x: w * 0.6, y: horizon + span * 0.5, size: 5.5 * s },
    { x: w * 0.86, y: horizon + span * 0.27, size: 5 * s },
  ];
}

/* The abra: a long low wooden water taxi with a flat canopy on posts, bow to the right, drawn in a box 30 by 14 units with its waterline at 9. */
export function abra(s: number): string {
  const X = (v: number) => n(v * s);
  const wl = 9;
  const hull =
    `M${X(1.2)} ${X(wl - 2.6)}Q${X(8)} ${X(wl - 2.1)} ${X(16)} ${X(wl - 2.1)}Q${X(24)} ${X(wl - 2.2)} ${X(28.6)} ${X(wl - 3.8)}` +
    `Q${X(27.4)} ${X(wl - 0.6)} ${X(24.5)} ${X(wl)}L${X(4)} ${X(wl)}Q${X(1.8)} ${X(wl - 0.4)} ${X(1.2)} ${X(wl - 2.6)}Z`;
  const reflect =
    `M${X(4)} ${X(wl)}L${X(24.5)} ${X(wl)}Q${X(27)} ${X(wl + 0.8)} ${X(27.6)} ${X(wl + 2.4)}Q${X(16)} ${X(wl + 1.6)} ${X(2)} ${X(wl + 1.9)}Q${X(2.4)} ${X(wl + 0.6)} ${X(4)} ${X(wl)}Z`;
  const posts = [6.4, 11.8, 17.2, 22.4].map((x) => `M${X(x)} ${X(wl - 2.2)}V${X(wl - 6.4)}`).join("");
  return (
    /* Its reflection and the thin lines of its wake. */
    `<path d="${reflect}" fill="${C.woodDark}" opacity="0.28"/>` +
    `<path d="M${X(5)} ${X(wl + 3.2)}H${X(22)}" stroke="${C.canopy}" stroke-width="${X(0.7)}" opacity="0.18" stroke-linecap="round"/>` +
    `<path d="M${X(0.2)} ${X(wl + 0.3)}H${X(-6)}M${X(1)} ${X(wl + 1.2)}H${X(-3.5)}" stroke="${C.ripple}" stroke-width="${X(0.35)}" opacity="0.7" stroke-linecap="round"/>` +
    /* The posts, the canopy and its lit edge. */
    `<path d="${posts}" stroke="${C.woodDark}" stroke-width="${X(0.38)}"/>` +
    `<path d="M${X(5.2)} ${X(wl - 6.2)}Q${X(14.5)} ${X(wl - 7.3)} ${X(23.8)} ${X(wl - 6.2)}L${X(23.4)} ${X(wl - 5.4)}Q${X(14.5)} ${X(wl - 6.3)} ${X(5.6)} ${X(wl - 5.4)}Z" fill="${C.canopy}"/>` +
    `<path d="M${X(5.4)} ${X(wl - 6.25)}Q${X(14.5)} ${X(wl - 7.35)} ${X(23.6)} ${X(wl - 6.25)}" stroke="${C.canopyLight}" stroke-width="${X(0.3)}" fill="none"/>` +
    /* The hull, its lit strake and the rail. */
    `<path d="${hull}" fill="${C.wood}"/>` +
    `<path d="M${X(1.6)} ${X(wl - 2.4)}Q${X(8)} ${X(wl - 1.9)} ${X(16)} ${X(wl - 1.9)}Q${X(24)} ${X(wl - 2)} ${X(28.2)} ${X(wl - 3.5)}" stroke="${C.woodLight}" stroke-width="${X(0.45)}" fill="none"/>` +
    `<path d="M${X(3.5)} ${X(wl - 0.9)}H${X(25.4)}" stroke="${C.woodDark}" stroke-width="${X(0.35)}" opacity="0.6"/>`
  );
}

/* ---------- The sky and the far bank ---------- */

function defs(w: number, h: number): string {
  const { horizon, quay } = layout(w, h);
  return (
    `<defs>` +
    `<radialGradient id="dubaiSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.sun}" stop-opacity="0.9"/><stop offset="0.2" stop-color="${C.sunGlow}" stop-opacity="0.55"/><stop offset="0.55" stop-color="${C.sunGlow}" stop-opacity="0.18"/><stop offset="1" stop-color="${C.sunGlow}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="dubaiDisc" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.sun}"/><stop offset="0.8" stop-color="${C.sun}"/><stop offset="1" stop-color="${C.sunGlow}"/></radialGradient>` +
    `<radialGradient id="dubaiLamp" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.lamp}" stop-opacity="0.85"/><stop offset="0.4" stop-color="${C.lamp}" stop-opacity="0.3"/><stop offset="1" stop-color="${C.lamp}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="dubaiHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.haze}" stop-opacity="0"/><stop offset="1" stop-color="${C.haze}" stop-opacity="0.85"/></linearGradient>` +
    `<linearGradient id="dubaiTower" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.towerDeep}"/><stop offset="1" stop-color="${C.tower}"/></linearGradient>` +
    `<linearGradient id="dubaiNeedle" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.rim}"/><stop offset="0.16" stop-color="${C.needle}"/><stop offset="1" stop-color="${C.towerDeep}"/></linearGradient>` +
    `<linearGradient id="dubaiWater" gradientUnits="userSpaceOnUse" x1="0" y1="${n(horizon)}" x2="0" y2="${n(quay)}"><stop offset="0" stop-color="${C.waterTop}"/><stop offset="0.3" stop-color="${C.waterMid}"/><stop offset="0.7" stop-color="${C.water}"/><stop offset="1" stop-color="${C.waterDeep}"/></linearGradient>` +
    `<linearGradient id="dubaiStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.stoneLight}"/><stop offset="0.5" stop-color="${C.stone}"/><stop offset="1" stop-color="${C.stoneShade}"/></linearGradient>` +
    `<linearGradient id="dubaiQuay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.quay}"/><stop offset="1" stop-color="${C.quayDeep}"/></linearGradient>` +
    `</defs>`
  );
}

/* A soft streak of cloud: rose, with a lit lower edge. */
function cloud(x: number, y: number, rx: number, ry: number, o: number): string {
  return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${C.cloud}" opacity="${o}"/><ellipse cx="${n(x + rx * 0.08)}" cy="${n(y + ry * 0.45)}" rx="${n(rx * 0.8)}" ry="${n(ry * 0.45)}" fill="${C.cloudLit}" opacity="${o}"/>`;
}

function sky(w: number, h: number): string {
  const { s, sunX, sunY, sunR } = layout(w, h);
  /* A thin new moon high in the lavender, its back to the sun. */
  const mx = w * 0.84;
  const my = h * 0.105;
  const mr = 3.6 * s;
  const moon = `<path d="M${n(mx)} ${n(my - mr)}A${n(mr)} ${n(mr)} 0 1 1 ${n(mx)} ${n(my + mr)}A${n(mr * 0.82)} ${n(mr)} 0 1 0 ${n(mx)} ${n(my - mr)}Z" fill="${C.moon}" opacity="0.9" transform="rotate(-28 ${n(mx)} ${n(my)})"/>`;
  return (
    moon +
    cloud(w * 0.06, h * 0.05, w * 0.3, h * 0.011, 0.55) +
    cloud(w * 0.16, h * 0.085, w * 0.2, h * 0.007, 0.45) +
    cloud(w * 0.98, h * 0.165, w * 0.26, h * 0.009, 0.45) +
    cloud(w * 0.9, h * 0.19, w * 0.16, h * 0.006, 0.35) +
    /* The sun's great soft light, then the disc going down behind the far bank. */
    `<circle cx="${n(sunX)}" cy="${n(sunY)}" r="${n(w * 0.62)}" fill="url(#dubaiSun)" opacity="0.75"/>` +
    `<circle cx="${n(sunX)}" cy="${n(sunY)}" r="${n(sunR)}" fill="url(#dubaiDisc)" opacity="0.95"/>` +
    cloud(w * 0.27, sunY - sunR * 0.35, w * 0.2, h * 0.0045, 0.6) +
    cloud(w * 0.6, h * 0.6, w * 0.22, h * 0.004, 0.4)
  );
}

function skyline(w: number, h: number): string {
  const { s, horizon } = layout(w, h);
  const all = towers(w, h);
  const far = all
    .filter((t) => t.far)
    .map((t) => towerPath(t, horizon, s))
    .join("");
  const near = all.filter((t) => !t.far);
  /* Each nearer tower, then a thin line of sunlight down its sunward edge. */
  const body = near.map((t) => towerPath(t, horizon, s)).join("");
  const rims = near
    .map((t) => {
      const l = t.x - t.wd / 2;
      const top = t.kind === "point" ? t.top + t.wd * 1.3 : t.kind === "slant" ? t.top + t.wd * 0.5 : t.top + t.wd * 0.4;
      return `M${n(l)} ${n(top)}h${n(0.5 * s)}V${n(horizon)}h${n(-0.5 * s)}Z`;
    })
    .join("");
  /* The far bank: a low line of wharves and houses, with dhows' masts. */
  let bank = `M0 ${n(horizon)}`;
  for (let i = 0; i <= 30; i++) {
    const x = (i / 30) * w;
    const y = horizon - h * (0.004 + rnd(i + 500) * 0.007);
    bank += `L${n(x)} ${n(y)}L${n(x + w / 45)} ${n(y)}`;
  }
  bank += `L${n(w)} ${n(horizon)}Z`;
  const masts = [0.08, 0.13, 0.52, 0.57, 0.79]
    .map((f, i) => `M${n(f * w)} ${n(horizon - h * 0.004)}V${n(horizon - h * (0.025 + rnd(i + 600) * 0.01))}`)
    .join("");
  return (
    `<path d="${far}" fill="${C.far}" opacity="0.85"/>` +
    `<path d="${body}" fill="url(#dubaiTower)" opacity="0.88"/>` +
    `<path d="${rims}" fill="${C.rim}" opacity="0.7"/>` +
    `<path d="${needlePath(w, h)}" fill="url(#dubaiNeedle)" opacity="0.9"/>` +
    `<path d="${panes(w, h, null)}" fill="${C.window}" opacity="0.4"/>` +
    /* Haze lying over the towers' feet, so they rise out of the warm air. */
    `<rect x="0" y="${n(horizon - h * 0.06)}" width="${n(w)}" height="${n(h * 0.06)}" fill="url(#dubaiHaze)"/>` +
    `<path d="${bank}" fill="${C.bank}" opacity="0.9"/>` +
    `<path d="${masts}" stroke="${C.bank}" stroke-width="${n(0.3 * s)}" opacity="0.9"/>`
  );
}

function water(w: number, h: number): string {
  const { s, horizon, quay, sunX } = layout(w, h);
  const span = quay - horizon;
  let out = `<rect x="0" y="${n(horizon)}" width="${n(w)}" height="${n(h - horizon)}" fill="url(#dubaiWater)"/>`;
  /* The towers' reflections, broken by the ripples into slices. */
  let refl = "";
  for (const t of towers(w, h)) {
    if (t.far) continue;
    const len = (horizon - t.top) * 0.75;
    for (let j = 0; j < 6; j++) {
      const y0 = horizon + (j / 6) * len;
      const shrink = 1 - j * 0.07;
      refl += `M${n(t.x - (t.wd / 2) * shrink + (rnd(j + t.x) - 0.5) * s)} ${n(y0 + 0.4 * s)}h${n(t.wd * shrink)}v${n((len / 6) * 0.62)}h${n(-t.wd * shrink)}z`;
    }
  }
  /* The needle's long reflection, thin and broken. */
  const { needleX, needleTop } = layout(w, h);
  const nl = Math.min((horizon - needleTop) * 0.7, span * 0.85);
  for (let j = 0; j < 9; j++) {
    const y0 = horizon + (j / 9) * nl;
    const wd = 3.4 * s * (1 - j / 10);
    refl += `M${n(needleX - wd / 2 + (rnd(j + 700) - 0.5) * s)} ${n(y0 + 0.5 * s)}h${n(wd)}v${n((nl / 9) * 0.55)}h${n(-wd)}z`;
  }
  out += `<path d="${refl}" fill="${C.towerDeep}" opacity="0.22"/>`;
  /* Ripples: thin pale lines across the creek, closer together in the distance. */
  let rip = "";
  for (let i = 0; i < 26; i++) {
    const f = Math.pow((i + 0.5) / 26, 1.5);
    const y = horizon + f * span;
    const x = rnd(i + 900) * w;
    const len = (0.06 + rnd(i + 950) * 0.16) * w * (0.5 + f);
    rip += `M${n(x - len / 2)} ${n(y)}h${n(len)}`;
  }
  out += `<path d="${rip}" stroke="${C.ripple}" stroke-width="${n(Math.max(0.6, 0.22 * s))}" stroke-linecap="round" opacity="0.45"/>`;
  /* The column of gold under the sun: short bright strokes, wider as they come near. */
  let col = "";
  for (let i = 0; i < 22; i++) {
    const f = (i + 0.3) / 22;
    const y = horizon + 0.3 * s + f * span * 0.98;
    const half = (1.8 + f * 9) * s * (0.5 + rnd(i + 1000) * 0.6);
    const dx = (rnd(i + 1100) - 0.5) * 4 * s * f;
    col += `M${n(sunX + dx - half)} ${n(y)}h${n(half * 2)}`;
  }
  out += `<path d="${col}" stroke="${C.gold}" stroke-width="${n(Math.max(0.8, 0.42 * s))}" stroke-linecap="round" opacity="0.75"/>`;
  out += `<ellipse cx="${n(sunX)}" cy="${n(horizon + 0.6 * s)}" rx="${n(w * 0.12)}" ry="${n(0.6 * s)}" fill="${C.sun}" opacity="0.7"/>`;
  return out;
}

/* Everything behind the abra: the sky, the skyline and the creek. */
export function back(w: number, h: number): string {
  return defs(w, h) + sky(w, h) + skyline(w, h) + water(w, h);
}

/* ---------- The old quarter, in front ---------- */

/* A coral stone house standing on the quay: x0 to x1, its roof at `roof`. Parapet, the ends of the roof beams, a door and small windows. */
function house(x0: number, x1: number, roof: number, quay: number, s: number, seed: number, lit: boolean): string {
  const wd = x1 - x0;
  let out = `<rect x="${n(x0)}" y="${n(roof)}" width="${n(wd)}" height="${n(quay - roof + 1)}" fill="url(#dubaiStone)"/>`;
  /* The shaded side, toward the viewer's right (the sun is behind, to the left). */
  out += `<rect x="${n(x1 - 1.6 * s)}" y="${n(roof)}" width="${n(1.6 * s)}" height="${n(quay - roof + 1)}" fill="${C.stoneShade}" opacity="0.8"/>`;
  /* The parapet with its small stepped crenels. */
  out += `<rect x="${n(x0 - 0.3 * s)}" y="${n(roof - 1.2 * s)}" width="${n(wd + 0.6 * s)}" height="${n(1.5 * s)}" fill="${C.stoneLight}"/>`;
  let cren = "";
  for (let x = x0 + 0.6 * s; x < x1 - 0.8 * s; x += 2.4 * s) cren += `M${n(x)} ${n(roof - 1.2 * s)}l${n(0.6 * s)} ${n(-1.1 * s)}l${n(0.6 * s)} ${n(1.1 * s)}z`;
  out += `<path d="${cren}" fill="${C.stoneLight}"/>`;
  /* The beam ends under the parapet. */
  let beams = "";
  for (let x = x0 + 1.2 * s; x < x1 - 1.2 * s; x += 2.6 * s) beams += `M${n(x)} ${n(roof + 0.6 * s)}h${n(0.6 * s)}v${n(0.7 * s)}h${n(-0.6 * s)}z`;
  out += `<path d="${beams}" fill="${C.woodDark}" opacity="0.85"/>`;
  /* A wooden door with a round head. */
  const dx = x0 + wd * (0.3 + rnd(seed) * 0.4);
  const dw = 3 * s;
  const dh = 5.6 * s;
  out += `<path d="M${n(dx - dw / 2)} ${n(quay)}V${n(quay - dh + dw / 2)}A${n(dw / 2)} ${n(dw / 2)} 0 0 1 ${n(dx + dw / 2)} ${n(quay - dh + dw / 2)}V${n(quay)}Z" fill="${C.wood}"/>`;
  out += `<path d="M${n(dx)} ${n(quay)}V${n(quay - dh + 0.6 * s)}" stroke="${C.woodDark}" stroke-width="${n(0.3 * s)}"/>`;
  /* Small windows with wooden frames; one lit if it is a lit house. */
  const rows = Math.max(1, Math.floor((quay - roof - 8 * s) / (5 * s)));
  let k = 0;
  for (let r = 0; r < rows; r++)
    for (let x = x0 + 2.6 * s; x < x1 - 3.6 * s; x += 5.2 * s) {
      k++;
      if (Math.abs(x + 0.9 * s - dx) < 3.4 * s && r === rows - 1) continue;
      const y = roof + 3 * s + r * 5 * s;
      const on = lit && k % 3 === 1;
      out += `<rect x="${n(x)}" y="${n(y)}" width="${n(1.8 * s)}" height="${n(2.6 * s)}" fill="${on ? C.lamp : C.woodDark}" opacity="${on ? 0.95 : 0.7}"/>`;
      out += `<rect x="${n(x - 0.35 * s)}" y="${n(y - 0.35 * s)}" width="${n(2.5 * s)}" height="${n(0.45 * s)}" fill="${C.wood}"/>`;
    }
  return out;
}

/* A square wind tower (barjeel) rising from a roof: its shaft, the tall open slots that catch the breeze, and its cap with corner posts. */
function windTower(x: number, roof: number, s: number, tall: number): string {
  const hw = 4.2 * s;
  const top = roof - tall * s;
  const slotTop = top + 1.8 * s;
  const slotBot = top + tall * s * 0.5;
  let out = `<rect x="${n(x - hw)}" y="${n(top)}" width="${n(hw * 2)}" height="${n(roof - top)}" fill="url(#dubaiStone)"/>`;
  out += `<rect x="${n(x + hw - 1.2 * s)}" y="${n(top)}" width="${n(1.2 * s)}" height="${n(roof - top)}" fill="${C.stoneShade}" opacity="0.85"/>`;
  /* The open slots, deep in shade, with thin stone between. */
  const slots = 4;
  const sw = (hw * 2 - 1.6 * s) / slots;
  let d = "";
  for (let i = 0; i < slots; i++) {
    const l = x - hw + 0.8 * s + i * sw + 0.25 * s;
    const r = l + sw - 0.5 * s;
    d += `M${n(l)} ${n(slotBot)}V${n(slotTop + (r - l) / 2)}A${n((r - l) / 2)} ${n((r - l) / 2)} 0 0 1 ${n(r)} ${n(slotTop + (r - l) / 2)}V${n(slotBot)}Z`;
  }
  out += `<path d="${d}" fill="${C.stoneDeep}"/>`;
  /* A ledge below the slots, the cap and its small corner posts. */
  out += `<rect x="${n(x - hw - 0.4 * s)}" y="${n(slotBot)}" width="${n(hw * 2 + 0.8 * s)}" height="${n(0.7 * s)}" fill="${C.stoneLight}"/>`;
  out += `<rect x="${n(x - hw - 0.4 * s)}" y="${n(top - 0.4 * s)}" width="${n(hw * 2 + 0.8 * s)}" height="${n(1.1 * s)}" fill="${C.stoneLight}"/>`;
  for (const px of [x - hw - 0.4 * s, x + hw - 0.6 * s]) out += `<path d="M${n(px)} ${n(top - 0.4 * s)}v${n(-1.4 * s)}l${n(0.5 * s)} ${n(-0.5 * s)}l${n(0.5 * s)} ${n(0.5 * s)}v${n(1.4 * s)}z" fill="${C.stoneLight}"/>`;
  /* Wooden poles crossing the shaft, as on the old towers. */
  out += `<path d="M${n(x - hw - 0.6 * s)} ${n(slotBot + 2.4 * s)}h${n(hw * 2 + 1.2 * s)}M${n(x - hw - 0.6 * s)} ${n(slotBot + 4.6 * s)}h${n(hw * 2 + 1.2 * s)}" stroke="${C.wood}" stroke-width="${n(0.4 * s)}" opacity="0.8"/>`;
  return out;
}

/* The small mosque: a plain prayer hall with a low dome, and its simple square minaret with one gallery. */
function mosque(x0: number, x1: number, roof: number, quay: number, s: number, minX: number, minTop: number): string {
  let out = house(x0, x1, roof, quay, s, 7, true);
  /* The dome on its drum. */
  const dx = (x0 + minX) / 2 - 1 * s;
  const r = 4.2 * s;
  out += `<rect x="${n(dx - r * 0.95)}" y="${n(roof - 1.2 * s - 1.4 * s)}" width="${n(r * 1.9)}" height="${n(1.6 * s)}" fill="${C.stoneLight}"/>`;
  out += `<path d="M${n(dx - r)} ${n(roof - 2.6 * s)}A${n(r)} ${n(r * 0.95)} 0 0 1 ${n(dx + r)} ${n(roof - 2.6 * s)}Z" fill="url(#dubaiStone)"/>`;
  out += `<path d="M${n(dx + r * 0.35)} ${n(roof - 2.6 * s - r * 0.88)}A${n(r)} ${n(r * 0.95)} 0 0 1 ${n(dx + r)} ${n(roof - 2.6 * s)}H${n(dx + r * 0.55)}Z" fill="${C.stoneShade}" opacity="0.7"/>`;
  out += `<path d="M${n(dx)} ${n(roof - 2.6 * s - r * 0.95)}v${n(-1.8 * s)}" stroke="${C.gold}" stroke-width="${n(0.35 * s)}"/><circle cx="${n(dx)}" cy="${n(roof - 2.6 * s - r * 0.95 - 1.9 * s)}" r="${n(0.45 * s)}" fill="${C.gold}"/>`;
  /* The minaret: a square shaft narrowing a little, a gallery, a smaller lantern and a pointed cap. */
  const base = roof;
  const gal = minTop + 9 * s;
  const a = 2.3 * s;
  const b = 1.9 * s;
  out += `<path d="M${n(minX - a)} ${n(base)}L${n(minX - b)} ${n(gal)}H${n(minX + b)}L${n(minX + a)} ${n(base)}Z" fill="url(#dubaiStone)"/>`;
  out += `<path d="M${n(minX + b - 0.8 * s)} ${n(gal)}H${n(minX + b)}L${n(minX + a)} ${n(base)}H${n(minX + a - 0.9 * s)}Z" fill="${C.stoneShade}" opacity="0.8"/>`;
  /* A few narrow openings up the shaft. */
  let slits = "";
  for (let y = gal + 4 * s; y < base - 3 * s; y += 5 * s) slits += `M${n(minX - 0.35 * s)} ${n(y)}h${n(0.7 * s)}v${n(1.8 * s)}h${n(-0.7 * s)}z`;
  out += `<path d="${slits}" fill="${C.stoneDeep}"/>`;
  /* The gallery: a ledge on small brackets, a low wall with openings. */
  out += `<rect x="${n(minX - 2.9 * s)}" y="${n(gal - 0.8 * s)}" width="${n(5.8 * s)}" height="${n(0.9 * s)}" fill="${C.stoneLight}"/>`;
  out += `<rect x="${n(minX - 2.6 * s)}" y="${n(gal - 2.4 * s)}" width="${n(5.2 * s)}" height="${n(1.7 * s)}" fill="url(#dubaiStone)"/>`;
  out += `<path d="M${n(minX - 1.7 * s)} ${n(gal - 2.1 * s)}h${n(0.7 * s)}v${n(1.1 * s)}h${n(-0.7 * s)}zM${n(minX - 0.35 * s)} ${n(gal - 2.1 * s)}h${n(0.7 * s)}v${n(1.1 * s)}h${n(-0.7 * s)}zM${n(minX + 1 * s)} ${n(gal - 2.1 * s)}h${n(0.7 * s)}v${n(1.1 * s)}h${n(-0.7 * s)}z" fill="${C.stoneDeep}"/>`;
  /* The lantern stage above it, the cap and the finial. */
  out += `<rect x="${n(minX - 1.3 * s)}" y="${n(minTop + 3.4 * s)}" width="${n(2.6 * s)}" height="${n(gal - 2.4 * s - minTop - 3.4 * s)}" fill="url(#dubaiStone)"/>`;
  out += `<path d="M${n(minX - 0.35 * s)} ${n(minTop + 4.2 * s)}h${n(0.7 * s)}v${n(1.6 * s)}h${n(-0.7 * s)}z" fill="${C.lamp}" opacity="0.9"/>`;
  out += `<path d="M${n(minX - 1.7 * s)} ${n(minTop + 3.5 * s)}L${n(minX)} ${n(minTop + 0.6 * s)}L${n(minX + 1.7 * s)} ${n(minTop + 3.5 * s)}Z" fill="${C.stoneLight}"/>`;
  out += `<path d="M${n(minX)} ${n(minTop + 0.8 * s)}V${n(minTop - 0.8 * s)}" stroke="${C.gold}" stroke-width="${n(0.3 * s)}"/><circle cx="${n(minX)}" cy="${n(minTop - 0.9 * s)}" r="${n(0.4 * s)}" fill="${C.gold}"/>`;
  return out;
}

/* A date palm: a gently leaning trunk with its rings, and a crown of arching fronds. */
function palm(x: number, base: number, tall: number, s: number, lean: number): string {
  const tx = x + lean * s;
  const ty = base - tall;
  let out = `<path d="M${n(x - 1 * s)} ${n(base)}Q${n(x + lean * 0.2 * s)} ${n(base - tall * 0.5)} ${n(tx - 0.5 * s)} ${n(ty)}L${n(tx + 0.5 * s)} ${n(ty)}Q${n(x + lean * 0.2 * s + 1.2 * s)} ${n(base - tall * 0.5)} ${n(x + 1 * s)} ${n(base)}Z" fill="${C.woodLight}"/>`;
  let rings = "";
  for (let i = 1; i < 12; i++) {
    const f = i / 12;
    const cx = x + (tx - x) * f * f + lean * 0.2 * s * f * (1 - f) * 2;
    const hw = (1 - f * 0.5) * s;
    rings += `M${n(cx - hw)} ${n(base - tall * f)}h${n(hw * 2)}`;
  }
  out += `<path d="${rings}" stroke="${C.wood}" stroke-width="${n(0.3 * s)}" opacity="0.7"/>`;
  /* Fronds: each a long curved leaf, darker beneath, drooping toward its tip. */
  const fronds = [-168, -145, -120, -95, -70, -42, -16, 12, 196, 160];
  fronds.forEach((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const len = (10 + rnd(i + 1200) * 4) * s;
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len * 0.7 + len * 0.42;
    const mx = tx + Math.cos(a) * len * 0.55;
    const my = ty + Math.sin(a) * len * 0.55 - len * 0.12;
    const nx = -Math.sin(a) * 1.3 * s;
    const ny = Math.cos(a) * 1.3 * s;
    out += `<path d="M${n(tx)} ${n(ty)}Q${n(mx + nx)} ${n(my + ny)} ${n(ex)} ${n(ey)}Q${n(mx - nx)} ${n(my - ny)} ${n(tx)} ${n(ty)}Z" fill="${i % 2 ? C.palm : C.palmDeep}"/>`;
  });
  return out;
}

/* A dhow moored at the quay: a deep wooden hull with a high stern, a raked mast with its sail furled along the yard. */
function dhow(x: number, wl: number, s: number): string {
  const L = 30 * s;
  const l = x - L / 2;
  const hull =
    `M${n(l)} ${n(wl - 5.2 * s)}L${n(l + 3 * s)} ${n(wl - 4.4 * s)}Q${n(x)} ${n(wl - 3.2 * s)} ${n(l + L - 4 * s)} ${n(wl - 4 * s)}L${n(l + L + 2 * s)} ${n(wl - 6.4 * s)}` +
    `Q${n(l + L - 1 * s)} ${n(wl - 1 * s)} ${n(l + L - 6 * s)} ${n(wl)}L${n(l + 3.2 * s)} ${n(wl)}Q${n(l + 0.8 * s)} ${n(wl - 1.4 * s)} ${n(l)} ${n(wl - 5.2 * s)}Z`;
  const mast = `M${n(x + 2 * s)} ${n(wl - 3.6 * s)}L${n(x + 3.7 * s)} ${n(wl - 22 * s)}`;
  const yard = `M${n(x - 7 * s)} ${n(wl - 15 * s)}L${n(x + 10 * s)} ${n(wl - 21 * s)}`;
  const rig = `M${n(x + 3.7 * s)} ${n(wl - 22 * s)}L${n(l + L + 1.6 * s)} ${n(wl - 6 * s)}M${n(x + 3.4 * s)} ${n(wl - 19.6 * s)}L${n(l + 1 * s)} ${n(wl - 5 * s)}`;
  return (
    `<path d="M${n(l + 3 * s)} ${n(wl)}H${n(l + L - 6 * s)}L${n(l + L - 7 * s)} ${n(wl + 2.6 * s)}H${n(l + 4 * s)}Z" fill="${C.woodDark}" opacity="0.25"/>` +
    `<path d="${rig}" stroke="${C.woodDark}" stroke-width="${n(0.2 * s)}" opacity="0.7"/>` +
    `<path d="${mast}" stroke="${C.woodDark}" stroke-width="${n(0.6 * s)}" stroke-linecap="round"/>` +
    `<path d="${yard}" stroke="${C.wood}" stroke-width="${n(0.5 * s)}" stroke-linecap="round"/>` +
    `<path d="M${n(x - 5.5 * s)} ${n(wl - 15.3 * s)}L${n(x + 8.5 * s)} ${n(wl - 20.3 * s)}Q${n(x + 2 * s)} ${n(wl - 16.8 * s)} ${n(x - 5 * s)} ${n(wl - 14.2 * s)}Z" fill="${C.stone}"/>` +
    `<path d="${hull}" fill="${C.wood}"/>` +
    `<path d="M${n(l + 1 * s)} ${n(wl - 4.6 * s)}L${n(l + 3 * s)} ${n(wl - 3.9 * s)}Q${n(x)} ${n(wl - 2.7 * s)} ${n(l + L - 4 * s)} ${n(wl - 3.5 * s)}L${n(l + L + 1.4 * s)} ${n(wl - 5.6 * s)}" stroke="${C.woodLight}" stroke-width="${n(0.5 * s)}" fill="none"/>` +
    /* The raised stern deck with its rail. */
    `<path d="M${n(l + 0.4 * s)} ${n(wl - 5.2 * s)}V${n(wl - 7 * s)}H${n(l + 6 * s)}V${n(wl - 4.2 * s)}" stroke="${C.woodDark}" stroke-width="${n(0.35 * s)}" fill="none"/>` +
    `<path d="M${n(l + 2 * s)} ${n(wl - 1.6 * s)}H${n(l + L - 5 * s)}" stroke="${C.woodDark}" stroke-width="${n(0.4 * s)}" opacity="0.5"/>`
  );
}

/* A lamp on a post at the quay's edge, with its warm light. */
function lamp(x: number, quay: number, s: number): string {
  const top = quay - 9 * s;
  return (
    `<circle cx="${n(x)}" cy="${n(top)}" r="${n(5 * s)}" fill="url(#dubaiLamp)"/>` +
    `<path d="M${n(x)} ${n(quay)}V${n(top + 1.2 * s)}" stroke="${C.woodDark}" stroke-width="${n(0.5 * s)}"/>` +
    `<path d="M${n(x - 0.9 * s)} ${n(top + 1.2 * s)}V${n(top - 0.6 * s)}L${n(x)} ${n(top - 1.6 * s)}L${n(x + 0.9 * s)} ${n(top - 0.6 * s)}V${n(top + 1.2 * s)}Z" fill="${C.lamp}"/>` +
    `<path d="M${n(x - 1.1 * s)} ${n(top - 0.6 * s)}H${n(x + 1.1 * s)}M${n(x - 1.1 * s)} ${n(top + 1.2 * s)}H${n(x + 1.1 * s)}" stroke="${C.woodDark}" stroke-width="${n(0.3 * s)}"/>`
  );
}

/* Where the old quarter stands, for the tests: the highest point of the front (the minaret's finial) and of the wind towers. */
export function quarter(w: number, h: number) {
  const { s, quay } = layout(w, h);
  return { minX: w * 0.355, minTop: h * 0.678, roofL: quay - 10 * s, roofR: quay - 9 * s };
}

/* Everything in front of the abra: the quay, the dhow, the houses, the mosque, the palm and the lamps. */
export function front(w: number, h: number): string {
  const { s, quay } = layout(w, h);
  const q = quarter(w, h);
  let out = "";
  /* The dhow sits at the quay in the open middle. */
  out += dhow(w * 0.5, quay + 0.4 * s, s);
  /* Left: a house with a tall wind tower, the mosque beside it. */
  out += windTower(w * 0.11, q.roofL, s, 17);
  out += house(-2 * s, w * 0.22, q.roofL, quay, s, 1, true);
  out += mosque(w * 0.2, w * 0.39, q.roofL + 1.5 * s, quay, s, q.minX, q.minTop);
  /* Right: the palm behind a lower house, then a house with its wind tower. */
  out += palm(w * 0.735, quay - 4 * s, h * 0.105, s, 3);
  out += house(w * 0.66, w * 0.8, q.roofR + 3 * s, quay, s, 3, true);
  out += windTower(w * 0.9, q.roofR - 1 * s, s, 15);
  out += house(w * 0.79, w + 2 * s, q.roofR - 1 * s, quay, s, 5, false);
  /* The quay: a stone edge and its lit top, then its face down to the foot of the screen. */
  out += `<rect x="0" y="${n(quay)}" width="${n(w)}" height="${n(h - quay)}" fill="url(#dubaiQuay)"/>`;
  out += `<rect x="0" y="${n(quay)}" width="${n(w)}" height="${n(0.8 * s)}" fill="${C.stoneLight}"/>`;
  let joints = "";
  for (let y = quay + 3 * s, r = 0; y < h; y += 3 * s, r++) {
    joints += `M0 ${n(y)}H${n(w)}`;
    for (let x = (r % 2) * 4 * s; x < w; x += 8 * s) joints += `M${n(x)} ${n(y - 3 * s)}v${n(3 * s)}`;
  }
  out += `<path d="${joints}" stroke="${C.quayDeep}" stroke-width="${n(0.25 * s)}" opacity="0.5"/>`;
  /* Mooring posts and the two lamps. */
  for (const f of [0.43, 0.64]) out += `<rect x="${n(f * w - 0.8 * s)}" y="${n(quay - 2.2 * s)}" width="${n(1.6 * s)}" height="${n(2.6 * s)}" rx="${n(0.5 * s)}" fill="${C.woodDark}"/>`;
  out += lamp(w * 0.405, quay, s) + lamp(w * 0.655, quay, s);
  return out;
}

export function scenery(w: number, h: number): string {
  return back(w, h) + front(w, h);
}
