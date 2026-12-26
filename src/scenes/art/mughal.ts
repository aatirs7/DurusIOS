import { SCENE_ART } from "../../theme/tokens";

/*
  Bhopal lake (the look keeps its first key, `mughal`): the Taj-ul-Masajid of
  Bhopal seen across the Upper Lake at golden hour, as SVG markup for a w by h
  window. Pure: no React, no colors of its own (SCENE_ART.mughal in
  theme/tokens).

  Back to front: a low golden sun framed by the minarets, streaks of cloud,
  the Shyamla hills in haze and the old city's houses among trees; the mosque,
  rose pink, with three white domes, a tall central arch with four cusped
  arches on each side of it, an octagonal minaret of four balconies at each
  end of the facade (as tall as the facade is wide), long arcades running out
  on both sides and steps down to the water; the lake with all of it held in
  the water; two slim boats, one with a shikara's canopy; water birds; lotus
  in the near corner and a gulmohar bough in flower across the top.

  The scene draws it in parts, `back`, the boats, the birds and `front`, so
  they can move. `scenery` is all of it at rest.
*/
const C = SCENE_ART.mughal;

const n = (v: number) => String(Math.round(v * 10) / 10);
const n2 = (v: number) => String(Math.round(v * 100) / 100);

/* A fixed scatter in 0 to 1, the same on every run. */
const rnd = (i: number, seed = 0): number => {
  const v = Math.sin(i * 127.1 + seed * 311.7 + 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/* Groups of strokes that shimmer in turn on the lake, and the steps of the celebration's wave of lamps. */
export const GLEAM_GROUPS = 3;
export const WAVE_STEPS = 9;

/*
  Where things stand. `u` is a hundredth of a minaret's height, `cx` the
  middle of the mosque, `by` the waterline at the foot of its steps, `foot`
  the top of the tab bar, `s` a hundredth of the width (less on a short wide
  window). `mass` is the tip of the great dome and `top` the tips of the
  minarets; `focus` is the point a small window onto the scene centers on.
*/
export function layout(w: number, h: number) {
  const by = h * 0.765;
  const u = Math.min(h * 0.00235, w * 0.0051);
  const s = Math.min(w / 100, (h * 0.46) / 100);
  const cx = w / 2;
  /* The scene is also drawn whole at a third of the size, in the welcome's small round windows, where the bar shrinks with it. */
  const foot = h - Math.min(84, h * 0.148);
  return { u, s, cx, by, foot, span: foot - by, top: by - 100 * u, mass: by - 74 * u, focus: { x: cx, y: by - 48 * u } };
}

type L = ReturnType<typeof layout>;

/* ---------- Shapes the mosque is made of, in its units: x from the middle, y up from the water ---------- */

function pen({ u, cx, by }: L) {
  const X = (x: number) => n(cx + x * u);
  const Y = (y: number) => n(by - y * u);
  const box = (x0: number, x1: number, y0: number, y1: number) => `M${X(x0)} ${Y(y0)}V${Y(y1)}H${X(x1)}V${Y(y0)}Z`;
  /* A plain pointed arch. */
  const arch = (x: number, r: number, y0: number, spring: number, apex: number) => {
    const d = apex - spring;
    return (
      `M${X(x - r)} ${Y(y0)}V${Y(spring)}C${X(x - r)} ${Y(spring + d * 0.55)} ${X(x - r * 0.4)} ${Y(apex - d * 0.14)} ${X(x)} ${Y(apex)}` +
      `C${X(x + r * 0.4)} ${Y(apex - d * 0.14)} ${X(x + r)} ${Y(spring + d * 0.55)} ${X(x + r)} ${Y(spring)}V${Y(y0)}Z`
    );
  };
  /* A cusped arch: the same line, scalloped, with `lobes` on each side of its point. */
  const cusped = (x: number, r: number, y0: number, spring: number, apex: number, lobes: number) => {
    const d = apex - spring;
    const at = (t: number): [number, number] => {
      const q = 1 - t;
      return [-(q * q * q * r + 3 * q * q * t * r + 3 * q * t * t * r * 0.4), spring + 3 * q * q * t * d * 0.55 + 3 * q * t * t * d * 0.86 + t * t * t * d];
    };
    let left = "";
    const pts = Array.from({ length: lobes + 1 }, (_, k) => at(k / lobes));
    const bulge = (a: [number, number], b: [number, number], side: number) => {
      /* Each scallop swells outward from the arch's line. */
      const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.42;
      const my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.42;
      return `Q${X(x + side * mx)} ${Y(my)} `;
    };
    for (let k = 1; k <= lobes; k++) left += `${bulge(pts[k - 1], pts[k], 1)}${X(x + pts[k][0])} ${Y(pts[k][1])}`;
    for (let k = lobes; k > 0; k--) left += `${bulge(pts[k - 1], pts[k], -1)}${X(x - pts[k - 1][0])} ${Y(pts[k - 1][1])}`;
    return `M${X(x - r)} ${Y(y0)}V${Y(spring)}${left}V${Y(y0)}Z`;
  };
  /* A bulbous dome on a neck of half width r: it swells well past its neck, then draws in to a point. */
  const onion = (x: number, y0: number, r: number, tall: number) => {
    const p = (fx: number, fy: number) => `${X(x + r * fx)} ${Y(y0 + tall * fy)}`;
    return `M${p(-0.86, 0)}C${p(-1.22, 0.12)} ${p(-1.3, 0.4)} ${p(-1.02, 0.6)}C${p(-0.72, 0.8)} ${p(-0.2, 0.86)} ${p(0, 1)}C${p(0.2, 0.86)} ${p(0.72, 0.8)} ${p(1.02, 0.6)}C${p(1.3, 0.4)} ${p(1.22, 0.12)} ${p(0.86, 0)}Z`;
  };
  return { X, Y, box, arch, cusped, onion };
}

/* The arches of the facade, four on each side of the great one, and those of the arcades that run out past the minarets. */
const BAYS = [15.4, 22.6, 29.8, 37] as const;
const ARCADE = [54.6, 59.8, 65, 70.2, 75.4] as const;
/* Where the minarets stand, and the height of each balcony. */
const MINARET = 45.5;
const BALCONY = [31, 49, 67, 83] as const;
/* Half a minaret's width at a height. */
const shaft = (y: number) => 3.5 - (y / 83) * 0.95;

/* ---------- The mosque ---------- */

function minaret(g: L, x: number, plain: boolean): string {
  const { X, Y, box, arch, onion } = pen(g);
  const { u } = g;
  /* Three of its eight sides are seen: one in shade, one full on, one in the light. */
  const side = (a: number, b: number) => `M${X(x + a * shaft(5))} ${Y(4)}L${X(x + a * shaft(83))} ${Y(83)}H${X(x + b * shaft(83))}L${X(x + b * shaft(5))} ${Y(4)}Z`;
  let rails = "";
  let under = "";
  let bands = "";
  let slits = "";
  for (const b of BALCONY) {
    const r = shaft(b);
    /* The balcony swells out on brackets, with a white rail around it. */
    under += `M${X(x - r)} ${Y(b - 2.6)}L${X(x - r - 1.9)} ${Y(b)}H${X(x + r + 1.9)}L${X(x + r)} ${Y(b - 2.6)}Z`;
    rails += box(x - r - 2.1, x + r + 2.1, b, b + 1.5);
  }
  for (const b of [12, 21, 40, 58, 75]) bands += box(x - shaft(b), x + shaft(b), b, b + 0.7);
  if (!plain) for (const b of [15, 24, 35.5, 43, 53.5, 61, 71, 77]) slits += arch(x, 0.62, b, b + 2, b + 3.2);
  return (
    `<path d="${side(-1, -0.42)}" fill="${C.pinkShade}"/><path d="${side(-0.42, 0.42)}" fill="${C.pink}"/><path d="${side(0.42, 1)}" fill="${C.pinkLit}"/>` +
    `<path d="${bands}" fill="${C.marble}" opacity="0.8"/><path d="${slits}" fill="${C.arch}" opacity="0.8"/>` +
    /* The open lantern under the dome. */
    `<path d="${box(x - 2.3, x + 2.3, 83, 89.2)}" fill="${C.pinkLit}"/>` +
    `<path d="${arch(x, 0.85, 84, 86.6, 88.4)}${arch(x - 1.6, 0.4, 84, 86.6, 88)}${arch(x + 1.6, 0.4, 84, 86.6, 88)}" fill="${C.arch}"/>` +
    `<path d="${under}" fill="${C.pinkDeep}"/><path d="${rails}" fill="${C.marble}"/>` +
    `<path d="${box(x - 3.1, x + 3.1, 88.9, 89.8)}" fill="${C.marbleShade}"/>` +
    `<path d="${onion(x, 89.8, 2.5, 7)}" fill="url(#mughalDome)" stroke="${C.marbleDeep}" stroke-width="${n2(0.2 * u)}" stroke-opacity="0.5"/>` +
    `<path d="M${X(x)} ${Y(96.4)}V${Y(100)}" stroke="${C.gold}" stroke-width="${n2(Math.max(0.6, 0.42 * u))}" stroke-linecap="round"/>`
  );
}

/* A white dome on its drum: a ring of small arches round the drum, a lotus collar under the bulb, a gilt finial. */
function dome(g: L, x: number, y0: number, drum: number, r: number, tall: number, tip: number, plain: boolean): string {
  const { X, Y, box, arch, onion } = pen(g);
  const { u } = g;
  const neck = y0 + drum;
  let ring = "";
  const k0 = r > 9 ? 7 : 5;
  for (let k = 0; k < k0; k++) {
    /* Closer together toward the edges, as they turn away round the drum. */
    const a = ((k + 0.5) / k0 - 0.5) * 2.7;
    ring += arch(x + Math.sin(a) * r * 0.9, r * 0.09 * Math.cos(a) + 0.12, y0 + drum * 0.25, y0 + drum * 0.55, y0 + drum * 0.8);
  }
  let petals = "";
  for (let k = 0; k < 9; k++) {
    const a = x - r * 0.92 + (k / 9) * r * 1.84;
    petals += `M${X(a)} ${Y(neck)}Q${X(a + r * 0.1)} ${Y(neck + r * 0.24)} ${X(a + r * 0.204)} ${Y(neck)}`;
  }
  /* A long soft light down the bulb, and the faint seams of its marble. */
  const detail =
    `<path d="M${X(x - r * 0.62)} ${Y(neck + tall * 0.2)}Q${X(x - r * 0.84)} ${Y(neck + tall * 0.44)} ${X(x - r * 0.4)} ${Y(neck + tall * 0.68)}Q${X(x - r * 0.52)} ${Y(neck + tall * 0.42)} ${X(x - r * 0.62)} ${Y(neck + tall * 0.2)}Z" fill="${C.lampCore}" opacity="0.9"/>` +
    `<path d="M${X(x + r * 0.42)} ${Y(neck)}Q${X(x + r * 0.7)} ${Y(neck + tall * 0.5)} ${X(x)} ${Y(neck + tall * 0.96)}M${X(x - r * 0.1)} ${Y(neck)}Q${X(x - r * 0.12)} ${Y(neck + tall * 0.5)} ${X(x)} ${Y(neck + tall * 0.96)}" fill="none" stroke="${C.marbleDeep}" stroke-width="${n2(0.2 * u)}" opacity="0.3"/>` +
    `<path d="${petals}" fill="${C.marbleWarm}" stroke="${C.marbleDeep}" stroke-width="${n2(0.18 * u)}" stroke-opacity="0.5"/>`;
  return (
    `<path d="${box(x - r * 0.95, x + r * 0.95, y0, neck)}" fill="url(#mughalDrum)"/>` +
    (plain ? "" : `<path d="${ring}" fill="${C.pinkDeep}" opacity="0.6"/>`) +
    `<path d="${box(x - r * 1.04, x + r * 1.04, neck - 0.9, neck)}" fill="${C.marble}"/>` +
    `<path d="${onion(x, neck, r, tall)}" fill="url(#mughalDome)" stroke="${C.marbleDeep}" stroke-width="${n2(0.22 * u)}" stroke-opacity="0.45"/>` +
    (plain ? "" : detail) +
    `<path d="M${X(x)} ${Y(neck + tall * 0.97)}V${Y(tip)}" stroke="${C.gold}" stroke-width="${n2(Math.max(0.7, r * 0.05 * u))}" stroke-linecap="round"/>` +
    `<circle cx="${X(x)}" cy="${Y(neck + tall + (tip - neck - tall) * 0.36)}" r="${n2(r * 0.085 * u)}" fill="${C.gold}"/>`
  );
}

/* A small white domed kiosk on slim posts, for the ends of the arcades and the corners of the great arch. */
function kiosk(g: L, x: number, y0: number, r: number): string {
  const { box, arch, onion } = pen(g);
  return (
    `<path d="${box(x - r, x + r, y0, y0 + r * 1.7)}" fill="${C.pinkLit}"/>` +
    `<path d="${arch(x - r * 0.46, r * 0.32, y0, y0 + r * 0.9, y0 + r * 1.4)}${arch(x + r * 0.46, r * 0.32, y0, y0 + r * 0.9, y0 + r * 1.4)}" fill="${C.arch}" opacity="0.85"/>` +
    `<path d="${box(x - r * 1.3, x + r * 1.3, y0 + r * 1.7, y0 + r * 2)}" fill="${C.marbleShade}"/>` +
    `<path d="${onion(x, y0 + r * 2, r * 0.9, r * 1.8)}" fill="url(#mughalDome)"/>`
  );
}

/* `plain` leaves out the fine work, for the mosque in the water. */
function mosque(g: L, plain = false): string {
  const { X, Y, box, arch, cusped } = pen(g);
  const { u } = g;
  const P: string[] = [];
  const add = (d: string, fill: string, extra = "") => P.push(`<path d="${d}" fill="${fill}"${extra}/>`);
  const line = (d: string, c: string, sw: number, extra = "") => P.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${n2(sw * u)}"${extra}/>`);
  const fine = !plain;

  /* The arcades on either side, low and long, with a kiosk at each end. */
  for (const e of [-1, 1]) {
    add(e < 0 ? box(-79, -44, 4, 17) : box(44, 79, 4, 17), e < 0 ? C.pinkShade : "url(#mughalWing)");
    add(e < 0 ? box(-79.6, -44, 16.4, 17.6) : box(44, 79.6, 16.4, 17.6), C.marbleWarm);
    if (fine) P.push(kiosk(g, e * 77.4, 17.6, 2.1));
  }
  add(ARCADE.map((a) => [-a, a].map((x) => cusped(x, 1.85, 4, 9.6, 13.8, plain ? 1 : 3)).join("")).join(""), "url(#mughalArch)");
  if (fine) {
    line(ARCADE.map((a) => [-a, a].map((x) => box(x - 2.4, x + 2.4, 4, 15)).join("")).join(""), C.pinkLit, 0.22, ` opacity="0.6"`);
  }

  /* The three white domes, over the prayer hall behind the facade. */
  P.push(dome(g, -26, 33, 6, 8, 16.5, 60.5, plain), dome(g, 26, 33, 6, 8, 16.5, 60.5, plain), dome(g, 0, 42, 6, 10.6, 21.6, 74, plain));

  /* The facade, and its row of white merlons. */
  add(box(-43, 43, 4, 33), "url(#mughalFace)");
  let teeth = "";
  for (let x = -41.6; x < 42; x += 2.6) if (Math.abs(x) > 11.5) teeth += `M${X(x - 1)} ${Y(33.8)}V${Y(35)}Q${X(x - 0.9)} ${Y(36)} ${X(x)} ${Y(36.8)}Q${X(x + 0.9)} ${Y(36)} ${X(x + 1)} ${Y(35)}V${Y(33.8)}Z`;
  if (fine) add(teeth, C.pinkLit);
  add(box(-43.4, 43.4, 32.6, 34), C.marbleWarm);
  add(BAYS.map((b) => [-b, b].map((x) => cusped(x, 2.75, 4, 14.5, 21, plain ? 2 : 4)).join("")).join(""), "url(#mughalArch)");
  if (fine) {
    /* Each bay framed in white, with a pair of small blind niches above. */
    line(BAYS.map((b) => [-b, b].map((x) => box(x - 3.3, x + 3.3, 4, 23)).join("")).join(""), C.marble, 0.3, ` opacity="0.75"`);
    add(BAYS.map((b) => [-b, b].map((x) => arch(x - 1.6, 1.05, 25, 27.6, 29.6) + arch(x + 1.6, 1.05, 25, 27.6, 29.6)).join("")).join(""), C.pinkDeep, ` opacity="0.75"`);
    line(`M${X(-42.6)} ${Y(31)}H${X(42.6)}M${X(-42.6)} ${Y(24)}H${X(42.6)}`, C.marble, 0.24, ` opacity="0.6"`);
  }

  /* The great central arch in its tall frame, stepped back in three orders. */
  add(box(-11.4, 11.4, 4, 45), "url(#mughalGate)");
  add(box(-12, 12, 44, 45.4), C.marble);
  if (fine) add([-9.3, -6.2, -3.1, 0, 3.1, 6.2, 9.3].map((x) => `M${X(x - 1.2)} ${Y(45.4)}V${Y(46.4)}Q${X(x - 1)} ${Y(47.4)} ${X(x)} ${Y(48.2)}Q${X(x + 1)} ${Y(47.4)} ${X(x + 1.2)} ${Y(46.4)}V${Y(45.4)}Z`).join(""), C.pinkLit);
  add(arch(0, 8.7, 4, 25, 40.6), C.marble);
  add(arch(0, 8, 4, 25, 39.4), C.pinkShade);
  add(cusped(0, 6.9, 4, 24.6, 37.2, 6), "url(#mughalIwan)");
  if (fine) {
    line(box(-10.4, 10.4, 4, 42.8), C.marble, 0.34, ` opacity="0.85"`);
    /* Two flowers of inlay in the corners over the arch. */
    for (const x of [-7.6, 7.6]) {
      let d = "";
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * 6.28319;
        d += `M${X(x)} ${Y(39.2)}Q${X(x + Math.cos(a + 0.4) * 1.1)} ${Y(39.2 + Math.sin(a + 0.4) * 1.1)} ${X(x + Math.cos(a) * 1.5)} ${Y(39.2 + Math.sin(a) * 1.5)}Q${X(x + Math.cos(a - 0.4) * 1.1)} ${Y(39.2 + Math.sin(a - 0.4) * 1.1)} ${X(x)} ${Y(39.2)}Z`;
      }
      add(d, C.marble, ` opacity="0.9"`);
    }
    /* Inside: a pierced window over three doorways, lamplight behind them. */
    add(arch(0, 3.5, 20, 25.4, 30.6), C.archGlow, ` opacity="0.55"`);
    let jali = "";
    for (let k = -3; k <= 3; k++) jali += `M${X(k * 1.7 - 3)} ${Y(20)}L${X(k * 1.7 + 3)} ${Y(30)}M${X(k * 1.7 + 3)} ${Y(20)}L${X(k * 1.7 - 3)} ${Y(30)}`;
    P.push(`<g clip-path="url(#mughalJali)"><path d="${jali}" fill="none" stroke="${C.archDeep}" stroke-width="${n2(0.42 * u)}"/></g>`);
    line(`M${X(-6.6)} ${Y(18.6)}H${X(6.6)}`, C.pinkDeep, 0.7);
  }
  add(cusped(0, 1.9, 4, 11.4, 16, 3) + cusped(-4.7, 1.3, 4, 10.4, 14, 3) + cusped(4.7, 1.3, 4, 10.4, 14, 3), C.archGlow, ` opacity="0.9"`);
  if (fine) for (const e of [-1, 1]) P.push(kiosk(g, e * 11.4, 45.4, 1.5));

  for (const e of [-1, 1]) P.push(minaret(g, e * MINARET, plain));

  /* The broad steps down to the water. */
  const steps: [number, number, number][] = [
    [80, 3.1, 4.3],
    [82, 1.9, 3.1],
    [84.5, 0.8, 1.9],
    [87.5, -0.4, 0.8],
  ];
  for (const [half, y0, y1] of steps) {
    if (plain) {
      add(box(-half, half, y0, y1), C.step);
      continue;
    }
    add(box(-half, half, y0, y1), C.stepShade);
    add(box(-half, half, y0 + (y1 - y0) * 0.45, y1), C.step);
    add(box(-half, half, y1 - 0.28, y1), C.stepLit);
  }
  return P.join("");
}

/* ---------- The sky, the hills and the old city ---------- */

/* A long thin cloud, tapering to nothing at both ends. */
const streak = (x: number, y: number, l: number, t: number) => `M${n(x)} ${n(y)}Q${n(x + l * 0.3)} ${n(y - t)} ${n(x + l * 0.62)} ${n(y - t * 0.5)}T${n(x + l)} ${n(y)}Q${n(x + l * 0.6)} ${n(y + t * 0.55)} ${n(x + l * 0.35)} ${n(y + t * 0.35)}T${n(x)} ${n(y)}Z`;

export const sunAt = (w: number, h: number) => {
  const { cx, by, u } = layout(w, h);
  return { x: cx, y: by - 52 * u, r: 35 * u };
};

function sky(w: number, h: number): string {
  const q = sunAt(w, h);
  /* How thick a cloud is, against the width. */
  const c = layout(w, h).s / 4;
  return (
    `<rect x="0" y="${n(h * 0.04)}" width="${w}" height="${n(h * 0.54)}" fill="url(#mughalDusk)"/>` +
    `<ellipse cx="${n(q.x)}" cy="${n(q.y)}" rx="${n(q.r * 3)}" ry="${n(q.r * 2.1)}" fill="url(#mughalGlow)"/>` +
    `<circle cx="${n(q.x)}" cy="${n(q.y)}" r="${n(q.r)}" fill="url(#mughalSun)"/>` +
    /* Each high cloud is lit from below: a rose streak, and a pale one lying just over it. */
    `<path d="${streak(-w * 0.1, h * 0.304, w * 0.72, 6 * c)}${streak(w * 0.5, h * 0.356, w * 0.7, 5 * c)}${streak(-w * 0.02, h * 0.208, w * 0.46, 4 * c)}${streak(w * 0.74, h * 0.232, w * 0.4, 4 * c)}" fill="${C.cloudRose}" opacity="0.5"/>` +
    `<path d="${streak(-w * 0.12, h * 0.3, w * 0.62, 6 * c)}${streak(w * 0.56, h * 0.352, w * 0.6, 5 * c)}${streak(w * 0.02, h * 0.205, w * 0.34, 4 * c)}${streak(w * 0.8, h * 0.229, w * 0.3, 3.4 * c)}" fill="${C.cloud}" opacity="0.85"/>` +
    `<path d="${streak(-w * 0.2, h * 0.583, w * 0.5, 4 * c)}${streak(w * 0.7, h * 0.566, w * 0.5, 4 * c)}${streak(w * 0.3, h * 0.6, w * 0.34, 2.6 * c)}" fill="${C.cloudRose}" opacity="0.8"/>`
  );
}

/* A ridge across the window from a few set heights (units over the water), as a closed smooth shape. */
function ridge(w: number, g: L, hs: readonly number[]): string {
  const st = w / (hs.length - 1);
  const Y = (v: number) => n(g.by - v * g.u);
  let d = `M0 ${n(g.by)}V${Y(hs[0])}`;
  for (let k = 1; k < hs.length; k++) d += `C${n((k - 0.5) * st)} ${Y(hs[k - 1])} ${n((k - 0.5) * st)} ${Y(hs[k])} ${n(k * st)} ${Y(hs[k])}`;
  return `${d}V${n(g.by)}Z`;
}

/* A round headed tree: one outline of six or so rounded boughs. */
function crown(x: number, y: number, r: number, k: number): string {
  const m = 6 + (k % 3);
  const at = (j: number) => {
    const a = (j / m) * 6.28319 + rnd(k, 5);
    const q = r * (0.86 + rnd(k * 7 + (j % m), 6) * 0.22);
    return [Math.cos(a) * q * 1.12, Math.sin(a) * q * 0.86] as const;
  };
  let d = `M${n(x + at(0)[0])} ${n(y + at(0)[1])}`;
  for (let j = 1; j <= m; j++) {
    const dx = at(j)[0] - at(j - 1)[0];
    const dy = at(j)[1] - at(j - 1)[1];
    const q = n(Math.hypot(dx, dy) * 0.56);
    d += `a${q} ${q} 0 0 1 ${n(dx)} ${n(dy)}`;
  }
  return `${d}Z`;
}

function land(w: number, h: number): string {
  const g = layout(w, h);
  const { u, by, cx } = g;
  let walls = "";
  let rose = "";
  let roofs = "";
  let holes = "";
  let trees = "";
  let deep = "";
  let lit = "";
  /* The old city climbs the slopes beyond the arcades: flat roofed houses, pale and rose, thinning as they rise. */
  const half = w / 2;
  for (let k = 0; k < 28; k++) {
    const e = k % 2 ? 1 : -1;
    const x = cx + e * (52 * u + rnd(k, 1) * Math.max(14 * u, half - 50 * u));
    const lift = (7 + rnd(k, 2) * 13) * u;
    const wd = (4 + rnd(k, 3) * 3.4) * u;
    const ht = (3 + rnd(k, 4) * 3.4) * u;
    const d = `M${n(x)} ${n(by - lift)}v${n(-ht)}h${n(wd)}v${n(ht)}z`;
    if (k % 3) walls += d;
    else rose += d;
    roofs += `M${n(x - 0.3 * u)} ${n(by - lift - ht)}h${n(wd + 0.6 * u)}v${n(-0.6 * u)}h${n(-wd - 0.6 * u)}z`;
    for (let j = 0; j < 2; j++) holes += `M${n(x + wd * (0.22 + j * 0.36))} ${n(by - lift - ht * 0.38)}v${n(-1.1 * u)}h${n(0.8 * u)}v${n(1.1 * u)}z`;
  }
  for (let k = 0; k < 28; k++) {
    const e = k % 2 ? 1 : -1;
    const f = rnd(k, 8);
    const x = cx + e * (50 * u + f * Math.max(12 * u, half - 46 * u));
    const r = (2.6 + rnd(k, 9) * 2.6) * u;
    const y = by - (3 + rnd(k, 10) * 15) * u;
    trees += crown(x, y, r, k);
    lit += `M${n(x - r * 0.6)} ${n(y - r * 0.2)}a${n(r * 0.5)} ${n(r * 0.42)} 0 0 1 ${n(r)} ${n(-r * 0.18)}a${n(r * 0.8)} ${n(r * 0.7)} 0 0 0 ${n(-r)} ${n(r * 0.18)}Z`;
  }
  /* The line of trees at the water's edge, clear of the steps. */
  for (let x = -4 * u, k = 0; x < w + 6 * u; x += 5.2 * u, k++) if (Math.abs(x - cx) > 86 * u || Math.abs(x - cx) > half - 3 * u) deep += crown(x, by - (2 + rnd(k, 11) * 2) * u, (3.4 + rnd(k, 12) * 1.8) * u, k + 60);
  return (
    `<path d="${ridge(w, g, [32, 35, 30, 25, 22, 24, 31, 38, 40])}" fill="url(#mughalHillFar)" opacity="0.85"/>` +
    `<path d="${ridge(w, g, [27, 23, 17, 13, 12, 13, 18, 22, 29])}" fill="url(#mughalHill)"/>` +
    `<path d="${walls}" fill="${C.house}"/><path d="${rose}" fill="${C.houseRose}"/><path d="${roofs}" fill="${C.houseTop}" opacity="0.6"/><path d="${holes}" fill="${C.arch}" opacity="0.5"/>` +
    `<path d="${trees}" fill="${C.treeFar}"/><path d="${lit}" fill="${C.treeLit}" opacity="0.8"/>` +
    `<path d="M0 ${n(by)}V${n(by - 2.4 * u)}H${n(w)}V${n(by)}Z" fill="${C.tree}"/><path d="${deep}" fill="${C.tree}"/>`
  );
}

/* ---------- The lake ---------- */

/* A stroke of light lying on the water: half length l, half thickness t. */
const glint = (x: number, y: number, l: number, t: number) => `M${n(x - l)} ${n(y)}q${n(l)} ${n2(-t)} ${n(l * 2)} 0q${n(-l)} ${n2(t)} ${n(-l * 2)} 0Z`;

/* How much shorter than itself the mosque lies in the water. */
const LIE = 0.56;

/* The strokes of light on the lake, all of them or only one of the groups that shimmer in turn. */
export function gleams(w: number, h: number, group: number | null): string {
  const { by, foot, span, cx, u, s } = layout(w, h);
  const under = h - foot;
  let gold = "";
  let pale = "";
  /* The sun's path: broken strokes under the great arch, wider and further apart as they come near. */
  for (let k = 0; k < 34; k++) {
    if (group !== null && k % GLEAM_GROUPS !== group) continue;
    const f = Math.pow((k + 0.6) / 34, 1.25);
    const y = by + 2 * u + f * (span + under * 0.36);
    const l = (4 + rnd(k, 21) * 9) * u * (0.6 + f * 1.1);
    const x = cx + (rnd(k, 22) - 0.5) * (16 + f * 34) * u;
    const t = (0.25 + f * 0.5) * u;
    gold += glint(x, y, l, t);
  }
  /* And light caught here and there across the open water. */
  for (let k = 0; k < 42; k++) {
    if (group !== null && k % GLEAM_GROUPS !== group) continue;
    const f = Math.pow(rnd(k, 23), 0.8);
    const y = by + 5 * u + f * (span + under * 0.83);
    const x = rnd(k, 24) * w;
    const l = (1 + rnd(k, 25) * 2.5) * s * (0.6 + f);
    pale += glint(x, y, l, 0.17 * s);
  }
  return `<path d="${gold}" fill="${C.sunPath}"/><path d="${pale}" fill="${C.ripple}" opacity="0.75"/>`;
}

function lake(w: number, h: number): string {
  const g = layout(w, h);
  const { by, span, u, cx } = g;
  /* Bands of the lake's own color laid across the reflections, more and thicker as they come near, so they break up like water. */
  let cuts = "";
  for (let k = 0; k < 44; k++) {
    const f = Math.pow((k + 1) / 44, 1.1);
    const y = by + 3 * u + f * span;
    const l = (8 + rnd(k, 31) * 26) * u * (0.5 + f * 0.7);
    const x = cx + (rnd(k, 32) - 0.5) * 185 * u;
    const t = (0.18 + f * 0.75) * u;
    cuts += glint(x, y, l, t);
  }
  const flip = `transform="matrix(1 0 0 ${-LIE} 0 ${n(by * (1 + LIE))})"`;
  return (
    `<rect x="0" y="${n(by)}" width="${w}" height="${n(h - by + 1)}" fill="url(#mughalLake)"/>` +
    /* The hills and the trees in the water, then the mosque. */
    `<g ${flip} opacity="0.4"><path d="${ridge(w, g, [27, 23, 17, 13, 12, 13, 18, 22, 29])}" fill="${C.tree}"/></g>` +
    `<ellipse cx="${n(cx)}" cy="${n(by + 22 * u)}" rx="${n(48 * u)}" ry="${n(36 * u)}" fill="url(#mughalWet)"/>` +
    `<g ${flip} opacity="0.72">${mosque(g, true)}</g>` +
    `<path d="${cuts}" fill="url(#mughalCut)"/>` +
    `<rect x="0" y="${n(by)}" width="${w}" height="${n(h - by + 1)}" fill="url(#mughalDeep)"/>` +
    `<g opacity="0.6">${gleams(w, h, null)}</g>` +
    /* A bright line where the lake meets the steps. */
    `<path d="M0 ${n(by + 0.6 * u)}H${n(w)}" stroke="${C.glint}" stroke-width="${n2(0.7 * u)}" opacity="0.65"/>`
  );
}

/* Where a glint catches on the open lake. */
export function glints(w: number, h: number): { x: number; y: number; size: number }[] {
  const { by, span, cx, s } = layout(w, h);
  return [
    { x: cx + 3 * s, y: by + span * 0.2, size: 5 * s },
    { x: cx - 7 * s, y: by + span * 0.42, size: 6 * s },
    { x: cx + 9 * s, y: by + span * 0.6, size: 6.5 * s },
    { x: cx - 3 * s, y: by + span * 0.84, size: 7 * s },
  ];
}

/* ---------- The boats ---------- */

/* Both boats are drawn bow to the right in a box 30 by 17 units, the waterline at 10. */
export const BOAT = { wd: 30, ht: 17, line: 10 } as const;

/* Where each boat rests in a still picture, how big it is against `s`, and its lane down the water. */
export const BOATS = [
  { rest: 0.27, size: 0.86, lane: 0.58, canopy: true, dir: 1, cross: 150 },
  { rest: 0.8, size: 0.5, lane: 0.25, canopy: false, dir: -1, cross: 210 },
] as const;

export function boat(s: number, canopy: boolean): string {
  const P = (x: number, y: number) => `${n2(x * s)} ${n2(y * s)}`;
  const line = (d: string, c: string, sw: number, extra = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n2(sw * s)}" stroke-linecap="round"${extra}/>`;
  /* A long slim hull, both ends drawn up out of the water. */
  const hull = `M${P(0.8, 6.6)}Q${P(5, 8.6)} ${P(15, 8.5)}Q${P(24.6, 8.5)} ${P(29.4, 5.4)}Q${P(26.4, 10.6)} ${P(21, 10.7)}H${n2(8 * s)}Q${P(3, 10.4)} ${P(0.8, 6.6)}Z`;
  let top = "";
  if (canopy) {
    /* Four slim posts, a curved roof with a scalloped edge, curtains tied back, a cushioned bench. */
    let edge = `M${P(8, 3.3)}`;
    for (let k = 0; k < 8; k++) edge += `q${P(0.72, 1.2)} ${P(1.44, 0)}`;
    top =
      `<path d="M${P(9.6, 7.2)}H${n2(18.4 * s)}V${n2(8.6 * s)}H${n2(9.6 * s)}Z" fill="${C.cushion}"/><path d="M${P(9.6, 7.9)}H${n2(18.4 * s)}V${n2(8.8 * s)}H${n2(9.6 * s)}Z" fill="${C.canopy}"/>` +
      line(`M${P(8.9, 3)}V${n2(8.6 * s)}M${P(18.7, 3)}V${n2(8.6 * s)}M${P(12.2, 3)}V${n2(7.3 * s)}M${P(15.4, 3)}V${n2(7.3 * s)}`, C.hullLit, 0.3) +
      `<path d="M${P(8.9, 3)}Q${P(11, 4.6)} ${P(9.2, 6.4)}L${P(8.9, 8.4)}ZM${P(18.7, 3)}Q${P(16.6, 4.6)} ${P(18.4, 6.4)}L${P(18.7, 8.4)}Z" fill="${C.canopyTrim}" opacity="0.9"/>` +
      `<path d="M${P(7.6, 3.4)}Q${P(8.4, 1)} ${P(13.8, 0.5)}Q${P(19.2, 1)} ${P(20, 3.4)}Z" fill="${C.canopy}"/>` +
      `<path d="M${P(8.6, 2.3)}Q${P(10, 1)} ${P(13.8, 0.6)}Q${P(12.6, 1.6)} ${P(12.4, 3.4)}H${n2(7.7 * s)}Z" fill="${C.canopyLit}"/>` +
      `<path d="${edge}Z" fill="${C.canopyTrim}"/>`;
  } else {
    /* A bare fishing boat: two thwarts and an oar laid across. */
    top = line(`M${P(10, 8)}H${n2(12 * s)}M${P(17, 8)}H${n2(19 * s)}`, C.hullLit, 0.7) + line(`M${P(6, 4.8)}L${P(20, 9.4)}`, C.hullLit, 0.38);
  }
  return (
    /* The boat in the water under it, then itself. */
    `<path d="M${P(5, 10.6)}H${n2(24 * s)}Q${P(21, 13)} ${P(15, 13.2)}Q${P(8, 13)} ${P(5, 10.6)}Z" fill="${C.hullDeep}" opacity="0.42"/>` +
    (canopy ? `<path d="M${P(9, 13.2)}Q${P(14, 16.4)} ${P(19, 13.2)}Z" fill="${C.canopy}" opacity="0.32"/>` : "") +
    top +
    `<path d="${hull}" fill="${C.hull}"/>` +
    `<path d="M${P(3.4, 9.2)}Q${P(9, 10)} ${P(15, 9.9)}Q${P(23, 9.9)} ${P(27.4, 8.2)}Q${P(25, 10.7)} ${P(21, 10.7)}H${n2(8 * s)}Q${P(5, 10.6)} ${P(3.4, 9.2)}Z" fill="${C.hullDeep}"/>` +
    line(`M${P(1.2, 6.9)}Q${P(5, 8.8)} ${P(15, 8.7)}Q${P(24.4, 8.7)} ${P(29, 5.8)}`, C.stripe, 0.42) +
    line(`M${P(2.4, 11.2)}h${n2(6 * s)}M${P(20, 11.4)}h${n2(7 * s)}M${P(6, 12.6)}h${n2(5 * s)}M${P(16, 14)}h${n2(5 * s)}`, C.glint, 0.28, ` opacity="0.7"`)
  );
}

/* ---------- The water birds ---------- */

/*
  Each bird: where it sits on the lake, and where it is in the air when the
  celebration comes to rest, in a loose line across the upper sky.
*/
export function flock(w: number, h: number): { x: number; y: number; tx: number; ty: number; size: number }[] {
  const { by, span, cx, s } = layout(w, h);
  const spots: [number, number][] = [
    [7, 0.42],
    [12.5, 0.36],
    [17, 0.44],
    [-32, 0.3],
    [-37, 0.36],
    [22, 0.38],
    [-42.5, 0.29],
    [28, 0.47],
  ];
  /* A bent skein, its leader up and to the right. */
  const air: [number, number][] = [
    [0.74, 0.262],
    [0.64, 0.272],
    [0.83, 0.284],
    [0.53, 0.289],
    [0.42, 0.311],
    [0.9, 0.312],
    [0.31, 0.338],
    [0.2, 0.37],
  ];
  return spots.map(([x, y], k) => ({ x: cx + x * s, y: by + y * span, tx: air[k][0] * w, ty: air[k][1] * h, size: (3.1 - k * 0.13) * s }));
}

/* A white bird resting on the water, facing `dir`, and a little of itself under it. */
function swimmer(x: number, y: number, r: number, dir: number): string {
  const P = (a: number, b: number) => `${n2(x + a * r * dir)} ${n2(y + b * r)}`;
  return (
    `<path d="M${P(-1.3, 0.12)}Q${P(-0.2, 1.1)} ${P(1, 0.12)}Z" fill="${C.bird}" opacity="0.35"/>` +
    /* The body, its tail lifted, and a long neck in a soft curve. */
    `<path d="M${P(-1.9, -0.95)}Q${P(-1.1, -1.15)} ${P(-0.3, -1)}Q${P(0.5, -0.9)} ${P(0.62, -1.3)}Q${P(0.66, -1.7)} ${P(0.5, -2)}Q${P(0.44, -2.5)} ${P(0.9, -2.5)}Q${P(1.18, -2.46)} ${P(1.62, -2.16)}Q${P(1.2, -2.2)} ${P(0.98, -2.08)}Q${P(1.24, -1.6)} ${P(1.16, -0.9)}Q${P(1.04, 0.1)} ${P(0.2, 0.18)}Q${P(-1.3, 0.24)} ${P(-1.9, -0.95)}Z" fill="${C.bird}"/>` +
    `<path d="M${P(-1.5, -0.62)}Q${P(-0.6, -0.5)} ${P(0.5, -0.5)}Q${P(-0.3, 0.12)} ${P(-0.8, -0.04)}Q${P(-1.2, -0.2)} ${P(-1.5, -0.62)}Z" fill="${C.birdShade}" opacity="0.6"/>`
  );
}

/* The kth bird of the flock, resting. */
export const swimmerAt = (b: { x: number; y: number; size: number }, k: number) => swimmer(b.x, b.y, b.size * 0.36, k % 3 === 1 ? -1 : 1);

/* All the birds on the water, for the still picture. */
export function swimmers(w: number, h: number): string {
  return flock(w, h)
    .map((b, k) => swimmerAt(b, k))
    .join("");
}

/* A bird on the wing in a box 20 by 10, seen from the side and a little below. */
export const WING = "M10 4.2Q6.6 0.6 0.4 1.5Q5 2.4 7.6 5.7L5.2 7.1Q8 7.4 10.4 6.5Q13.4 6.7 15.6 5.6L13 5Q15.6 1.9 19.6 1.7Q13.6 0.3 11.2 4.1Z";

/* ---------- The near corner and the bough ---------- */

function lotus(x: number, y: number, r: number): string {
  /* Outer petals first, then the inner ones, each a pointed oval leaning out from the foot of the flower. */
  const petal = (a: number, l: number, t: number) => {
    const sx = Math.sin(a);
    const sy = -Math.cos(a);
    const px = -sy * t;
    const py = sx * t;
    return `M${n(x)} ${n(y)}Q${n(x + (sx * l * 0.55 + px) * r)} ${n(y + (sy * l * 0.55 + py) * r)} ${n(x + sx * l * r)} ${n(y + sy * l * r)}Q${n(x + (sx * l * 0.55 - px) * r)} ${n(y + (sy * l * 0.55 - py) * r)} ${n(x)} ${n(y)}Z`;
  };
  return (
    `<path d="${[-1.35, 1.35, -0.95, 0.95].map((a) => petal(a, 1.12, 0.4)).join("")}" fill="${C.lotusDeep}"/>` +
    `<path d="${[-0.6, 0.6, -1.1, 1.1].map((a) => petal(a, 1.1, 0.4)).join("")}" fill="${C.lotus}"/>` +
    `<path d="${[-0.28, 0.28, 0].map((a) => petal(a, 1.12, 0.36)).join("")}" fill="${C.lotusLit}"/>` +
    `<path d="${petal(0, 0.55, 0.22)}" fill="${C.lotus}" opacity="0.6"/>`
  );
}

function pads(w: number, h: number): string {
  const { s, foot } = layout(w, h);
  /* From the right edge inward: across, up from the tab bar, half width. */
  const all: [number, number, number][] = [
    [3, 9.6, 6],
    [14, 7.4, 5.2],
    [6, 4.4, 7],
    [22, 3, 6],
    [33, 1.4, 4.6],
    [12, -1.6, 8],
    [27, -4.6, 7],
    [2, -8, 8],
    [42, -6.6, 5.4],
    [17, -11.5, 9],
    [34, -14, 7.6],
    [92, 0.6, 5],
    [98, -4.6, 6.6],
    [86, -8, 6],
    [96, -14, 8],
    [76, -16, 6],
  ];
  let body = "";
  let shade = "";
  let veins = "";
  let rims = "";
  all.forEach(([dx, dy, r], k) => {
    const x = w - dx * s;
    const y = foot - dy * s;
    const rx = r * s;
    const ry = r * s * 0.3;
    /* A round leaf with a slit cut in to its middle. */
    const a = 0.5 + rnd(k, 41) * 2;
    const p = (t: number, q = 1) => `${n(x + Math.cos(t) * rx * q)} ${n(y + Math.sin(t) * ry * q)}`;
    shade += `M${n(x - rx)} ${n(y + ry * 0.35)}a${n(rx)} ${n(ry)} 0 1 0 ${n(rx * 2)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-rx * 2)} 0Z`;
    body += `M${n(x)} ${n(y)}L${p(a + 0.16)}A${n(rx)} ${n(ry)} 0 1 1 ${p(a - 0.16)}Z`;
    for (let j = 1; j < 7; j++) veins += `M${n(x)} ${n(y)}L${p(a + (j / 7) * 6.28319, 0.86)}`;
    rims += `M${p(3.5, 0.97)}A${n(rx)} ${n(ry)} 0 0 1 ${p(5.7, 0.97)}`;
  });
  const flower = (dx: number, dy: number, r: number) => lotus(w - dx * s, foot - dy * s, r * s);
  const bud = (dx: number, dy: number, tall: number) => {
    const x = w - dx * s;
    const y = foot - dy * s;
    return `<path d="M${n(x)} ${n(y)}Q${n(x + 0.8 * s)} ${n(y - tall * 0.5 * s)} ${n(x)} ${n(y - tall * s)}" fill="none" stroke="${C.padDeep}" stroke-width="${n2(0.42 * s)}"/><path d="M${n(x)} ${n(y - (tall - 0.6) * s)}q${n(-1.7 * s)} ${n(-1.6 * s)} 0 ${n(-4.2 * s)}q${n(1.7 * s)} ${n(2.6 * s)} 0 ${n(4.2 * s)}Z" fill="${C.lotus}"/><path d="M${n(x)} ${n(y - (tall - 0.6) * s)}q${n(-0.1 * s)} ${n(-1.8 * s)} 0 ${n(-4.2 * s)}q${n(1.7 * s)} ${n(2.6 * s)} 0 ${n(4.2 * s)}Z" fill="${C.lotusDeep}"/>`;
  };
  return (
    `<path d="${shade}" fill="${C.lakeFoot}" opacity="0.5"/><path d="${body}" fill="url(#mughalPad)"/>` +
    `<path d="${veins}" fill="none" stroke="${C.padDeep}" stroke-width="${n2(0.22 * s)}" opacity="0.55"/><path d="${rims}" fill="none" stroke="${C.padLit}" stroke-width="${n2(0.4 * s)}" stroke-linecap="round"/>` +
    bud(17.5, 8, 6.4) +
    flower(8.6, 8, 5.4) +
    flower(24.4, 3.4, 4.2) +
    flower(95, -1, 3.6) +
    flower(30, -8, 5)
  );
}

/* One gulmohar flower: four flame petals that narrow to a stalk, and a fifth, pale one. */
function blossom(x: number, y: number, r: number, turn: number, pale: string[], reds: string[], hearts: string[]): void {
  for (let k = 0; k < 5; k++) {
    const a = turn + (k / 5) * 6.28319;
    const c = Math.cos(a) * r;
    const q = Math.sin(a) * r;
    /* Along the petal and across it, from its foot at the heart of the flower. */
    const at = (f: number, g: number) => `${n(c * f - q * g)} ${n(q * f + c * g)}`;
    const d = `M${n(x)} ${n(y)}c${at(0.5, 0.1)} ${at(0.6, 0.62)} ${at(1, 0.34)}q${at(0.12, -0.34)} ${at(0, -0.68)}c${at(-0.4, -0.28)} ${at(-0.5, 0.24)} ${at(-1, 0.34)}z`;
    if (k === 0) pale.push(d);
    else reds.push(d);
    if (k === 0 || k === 2) hearts.push(`M${n(x)} ${n(y)}l${at(0.62, 0.12)}`);
  }
}

/* A feathery leaf: a curved rib with pairs of small leaflets along it. */
function frond(x: number, y: number, a: number, l: number, bend: number): { rib: string; leaves: string } {
  const at = (t: number) => {
    const q = a + bend * t;
    return [x + Math.cos(q) * l * t, y + Math.sin(q) * l * t + l * 0.12 * t * t, q] as const;
  };
  const [ex, ey] = at(1);
  const [mx, my] = at(0.5);
  let leaves = "";
  const m = 11;
  for (let k = 1; k <= m; k++) {
    const t = k / m;
    const [px, py, q] = at(t);
    const ll = l * 0.27 * Math.sin((0.16 + t * 0.8) * 2.9);
    for (const e of [-1, 1]) leaves += `M${n(px)} ${n(py)}l${n(Math.cos(q + e * 1.15) * ll)} ${n(Math.sin(q + e * 1.15) * ll)}`;
  }
  return { rib: `M${n(x)} ${n(y)}Q${n(mx * 2 - (x + ex) / 2)} ${n(my * 2 - (y + ey) / 2)} ${n(ex)} ${n(ey)}`, leaves };
}

/* The gulmohar: a bough in from the top right corner, and the tip of another at the left. */
function bough(w: number, h: number): string {
  const { s } = layout(w, h);
  const k = Math.min(s, 4.3);
  const R = (x: number, y: number) => `${n(w - x * k)} ${n(y * k)}`;
  const A = (x: number, y: number) => `${n(x * k)} ${n(y * k)}`;
  const wood =
    `<path d="M${R(-2, 11)}Q${R(12, 11.5)} ${R(24, 7.6)}T${R(46, 5.4)}" fill="none" stroke="${C.bark}" stroke-width="${n2(1.1 * k)}" stroke-linecap="round"/>` +
    `<path d="M${R(9, 11)}Q${R(13, 15)} ${R(13.6, 20)}M${R(24, 7.6)}Q${R(29, 10)} ${R(33, 13)}M${A(-2, 5)}Q${A(6, 6)} ${A(13, 10.4)}" fill="none" stroke="${C.bark}" stroke-width="${n2(0.62 * k)}" stroke-linecap="round"/>` +
    `<path d="M${R(-2, 10.7)}Q${R(12, 11.1)} ${R(24, 7.2)}T${R(45, 5.1)}" fill="none" stroke="${C.barkLit}" stroke-width="${n2(0.32 * k)}" stroke-linecap="round"/>`;
  /* Leaves: from the edge (minus is the left side), down, angle, length, bend. */
  const leaves: [number, number, number, number, number][] = [
    [6, 11, 1.9, 13, 0.3],
    [13, 19, 2.3, 11, -0.5],
    [13.4, 19.4, 1.2, 11, 0.4],
    [2, 11, 1.5, 12, 0.2],
    [18, 10, 2.2, 12, -0.4],
    [24, 7.6, 1.9, 9.5, 0.3],
    [32, 12.4, 2.7, 10, -0.5],
    [33, 13, 1.9, 9, 0.2],
    [38, 6, 2.3, 10, -0.3],
    [46, 5.4, 2.9, 10, -0.6],
    [45, 5.4, 3.6, 8, -0.5],
    [30, 6.6, 3.9, 8, 0.3],
    [14, 10.6, 4.1, 9, 0.3],
    [-8, 7.4, 1.1, 10, 0.3],
    [-13, 10.4, 0.7, 9, 0.5],
    [-3, 5.6, 1.4, 11, 0.2],
    [-11, 9, -0.3, 9, 0.5],
  ];
  const tones: Record<string, { rib: string; leaves: string }> = { [C.leafDeep]: { rib: "", leaves: "" }, [C.leaf]: { rib: "", leaves: "" }, [C.leafLit]: { rib: "", leaves: "" } };
  const names = [C.leafDeep, C.leaf, C.leafLit];
  leaves.forEach(([dx, y, a, l, b], j) => {
    const f = frond(dx < 0 ? -dx * k : w - dx * k, y * k, a, l * k, b);
    const t = tones[names[j % 3]];
    t.rib += f.rib;
    t.leaves += f.leaves;
  });
  const green = names.map((c) => `<path d="${tones[c].leaves}" fill="none" stroke="${c}" stroke-width="${n2(0.46 * k)}" stroke-linecap="round"/><path d="${tones[c].rib}" fill="none" stroke="${c}" stroke-width="${n2(0.24 * k)}"/>`).join("");
  /* The flowers, in clusters along the wood. */
  const clusters: [number, number, number][] = [
    [4, 9.4, 6],
    [14.6, 12, 5],
    [22.5, 7.4, 5],
    [33.4, 11.6, 4],
    [43, 5.6, 4],
    [-6, 6.4, 4],
    [-13, 10, 4],
  ];
  const pale: string[] = [];
  const red: string[][] = [[], [], []];
  const hearts: string[] = [];
  let buds = "";
  clusters.forEach(([dx, y, m], j) => {
    const x0 = dx < 0 ? -dx * k : w - dx * k;
    for (let i = 0; i < m; i++) {
      const a = i * 2.4 + j;
      const d = (0.9 + Math.sqrt(i) * 1.35) * k;
      blossom(x0 + Math.cos(a) * d * 1.15, y * k + Math.sin(a) * d * 0.85, (1.75 + rnd(i + j * 9, 51) * 0.6) * k, rnd(i + j * 9, 52) * 6.3, pale, red[(i + j) % 3], hearts);
    }
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + i * 0.7 + j * 0.3;
      const bx = x0 + Math.cos(a) * 5.4 * k;
      const by = y * k + Math.sin(a) * 4.2 * k;
      buds += `M${n(bx - 0.5 * k)} ${n(by)}a${n2(0.5 * k)} ${n2(0.62 * k)} 0 1 0 ${n2(k)} 0a${n2(0.5 * k)} ${n2(0.62 * k)} 0 1 0 ${n2(-k)} 0Z`;
    }
  });
  return (
    green +
    wood +
    `<path d="${buds}" fill="${C.leafLit}"/>` +
    `<path d="${red[0].join("")}" fill="${C.flameDeep}"/><path d="${red[1].join("")}" fill="${C.flame}"/><path d="${red[2].join("")}" fill="${C.flameLit}"/><path d="${pale.join("")}" fill="${C.flamePale}"/>` +
    `<path d="${hearts.join("")}" stroke="${C.flameDeep}" stroke-width="${n2(0.16 * k)}" opacity="0.7"/>`
  );
}

/* ---------- The light ---------- */

/*
  The lamps, by the celebration's step: the great arch first, then each pair
  of bays outward, then the arcades, then up the minarets balcony by balcony.
*/
export function lamps(w: number, h: number): { x: number; y: number; r: number; step: number }[] {
  const { u, cx, by } = layout(w, h);
  const out: { x: number; y: number; r: number; step: number }[] = [];
  const add = (x: number, y: number, r: number, step: number) => {
    for (const e of x === 0 ? [1] : [-1, 1]) out.push({ x: cx + e * x * u, y: by - y * u, r: r * u, step });
  };
  add(0, 33.4, 0.95, 0);
  add(4.7, 16.4, 0.7, 0);
  BAYS.forEach((b, k) => add(b, 18, 0.75, 1 + Math.floor(k / 2)));
  ARCADE.forEach((a, k) => add(a, 11.6, 0.6, 3 + Math.floor(k / 3)));
  BALCONY.forEach((b, k) => {
    const r = shaft(b) + 1.4;
    add(MINARET, b + 2.4, 0.75, 5 + k);
    add(MINARET - r, b + 2.4, 0.5, 5 + k);
    add(MINARET + r, b + 2.4, 0.5, 5 + k);
  });
  return out;
}

/* The lamps of one step, lit (or of every step, for null), with their bloom, the light in the arches behind them and its fall on the water. */
export function wave(w: number, h: number, step: number | null): string {
  const g = layout(w, h);
  const { by, u, cx } = g;
  const { arch, box } = pen(g);
  const id = `mughalLamp${step === null ? "All" : step}`;
  const on = (k: number) => step === null || step === k;
  const ps = lamps(w, h).filter((p) => on(p.step));
  let fill = "";
  if (on(0)) fill += arch(0, 6.7, 4, 24, 37);
  BAYS.forEach((b, k) => (on(1 + Math.floor(k / 2)) ? (fill += arch(-b, 2.6, 4, 14, 20.6) + arch(b, 2.6, 4, 14, 20.6)) : ""));
  ARCADE.forEach((a, k) => (on(3 + Math.floor(k / 3)) ? (fill += arch(-a, 1.75, 4, 9.4, 13.4) + arch(a, 1.75, 4, 9.4, 13.4)) : ""));
  BALCONY.forEach((b, k) => {
    if (on(5 + k)) for (const e of [-1, 1]) fill += box(e * MINARET - shaft(b) - 2.1, e * MINARET + shaft(b) + 2.1, b, b + 1.5);
  });
  /* On the water: a few broken strokes under each lamp, at the depth where it lies. */
  let wet = "";
  ps.forEach((p, i) => {
    const y = by + (by - p.y) * LIE;
    for (let k = 0; k < 3; k++) {
      const l = (0.6 + rnd(i * 5 + k, 61) * 2) * u;
      const yy = y + (k - 0.6) * 2.3 * u;
      if (yy > by + u) wet += `M${n(p.x - l)} ${n(yy)}h${n(l * 2)}`;
    }
  });
  if (on(0)) for (let k = 0; k < 10; k++) wet += `M${n(cx - (2 + rnd(k, 62) * 7) * u)} ${n(by + (3 + k * 3.4) * u)}h${n((5 + rnd(k, 63) * 7) * u)}`;
  const dots = (r: number) => ps.map((p) => `M${n(p.x - p.r * r)} ${n(p.y)}a${n(p.r * r)} ${n(p.r * r)} 0 1 0 ${n(p.r * r * 2)} 0a${n(p.r * r)} ${n(p.r * r)} 0 1 0 ${n(-p.r * r * 2)} 0Z`).join("");
  return (
    `<defs><radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.lamp}" stop-opacity="0.85"/><stop offset="0.35" stop-color="${C.lampGlow}" stop-opacity="0.35"/><stop offset="1" stop-color="${C.lampGlow}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${id}Fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.lampGlow}" stop-opacity="0.35"/><stop offset="1" stop-color="${C.lamp}" stop-opacity="0.85"/></linearGradient></defs>` +
    `<path d="${fill}" fill="url(#${id}Fill)"/>` +
    ps
      .filter((p) => p.r > 0.5 * u)
      .map((p) => `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(p.r * 7)}" fill="url(#${id})"/>`)
      .join("") +
    `<path d="${wet}" stroke="${C.lamp}" stroke-width="${n2(0.62 * u)}" stroke-linecap="round" opacity="0.7"/>` +
    `<path d="${dots(1.15)}" fill="${C.lamp}"/><path d="${dots(0.45)}" fill="${C.lampCore}"/>`
  );
}

/* The last warmth of the sun: a bloom round it and on the water under it. */
export function bloom(w: number, h: number): string {
  const { cx, by, u } = layout(w, h);
  const q = sunAt(w, h);
  return (
    `<defs><radialGradient id="mughalBreath" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.sunGlow}" stop-opacity="0.5"/><stop offset="0.5" stop-color="${C.sunGlow}" stop-opacity="0.2"/><stop offset="1" stop-color="${C.sunGlow}" stop-opacity="0"/></radialGradient></defs>` +
    `<circle cx="${n(cx)}" cy="${n(q.y)}" r="${n(q.r * 1.9)}" fill="url(#mughalBreath)" opacity="0.6"/>` +
    `<ellipse cx="${n(cx)}" cy="${n(by + 26 * u)}" rx="${n(44 * u)}" ry="${n(24 * u)}" fill="url(#mughalBreath)"/>`
  );
}

/* The evening light that breathes over the picture: that bloom, and every lamp. */
export function glow(w: number, h: number): string {
  return bloom(w, h) + wave(w, h, null);
}

/* ---------- The whole ---------- */

function defs(w: number, h: number): string {
  const g = layout(w, h);
  const { by, u, cx } = g;
  const { Y, arch } = pen(g);
  const lin = (id: string, stops: [number, string, number?][], dir = `x1="0" y1="0" x2="0" y2="1"`) =>
    `<linearGradient id="mughal${id}" ${dir}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? "" : ` stop-opacity="${a}"`}/>`).join("")}</linearGradient>`;
  const across = `x1="0" y1="0" x2="1" y2="0"`;
  const up = (y0: number, y1: number) => `gradientUnits="userSpaceOnUse" x1="0" y1="${Y(y1)}" x2="0" y2="${Y(y0)}"`;
  const q = sunAt(w, h);
  return (
    `<defs>` +
    `<radialGradient id="mughalGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.sunGlow}" stop-opacity="0.85"/><stop offset="0.45" stop-color="${C.sunGlow}" stop-opacity="0.4"/><stop offset="1" stop-color="${C.sunGlow}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="mughalWet" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.lakeTop}" stop-opacity="0.95"/><stop offset="0.5" stop-color="${C.lakeTop}" stop-opacity="0.5"/><stop offset="1" stop-color="${C.lakeRose}" stop-opacity="0"/></radialGradient>` +
    lin("Sun", [
      [0, C.sun],
      [1, C.sunLow],
    ], `gradientUnits="userSpaceOnUse" x1="${n(cx)}" y1="${n(q.y - q.r)}" x2="${n(cx)}" y2="${n(q.y + q.r)}"`) +
    /* A blush through the middle of the sky, where the blue turns to gold. */
    lin("Dusk", [
      [0, C.cloud, 0],
      [0.32, C.cloud, 0.5],
      [0.6, C.duskRose, 0.62],
      [1, C.cloudRose, 0],
    ]) +
    lin("HillFar", [
      [0, C.hillFar],
      [1, C.hillFarFoot],
    ], up(8, 40)) +
    lin("Hill", [
      [0, C.hill],
      [1, C.hillFoot],
    ], up(0, 28)) +
    lin("Dome", [
      [0, C.marbleWarm],
      [0.3, C.marble],
      [0.62, C.marbleWarm],
      [1, C.marbleShade],
    ], `x1="0" y1="0.35" x2="1" y2="0.65"`) +
    lin("Drum", [
      [0, C.pink],
      [0.35, C.pinkLit],
      [1, C.pinkShade],
    ], across) +
    lin("Face", [
      [0, C.pinkLit],
      [0.35, C.pink],
      [1, C.pinkShade],
    ], up(4, 34)) +
    lin("Gate", [
      [0, C.pinkLit],
      [0.6, C.pink],
      [1, C.pinkShade],
    ], up(4, 46)) +
    lin("Wing", [
      [0, C.pink],
      [1, C.pinkShade],
    ], up(4, 17)) +
    lin("Arch", [
      [0, C.archDeep],
      [0.6, C.arch],
      [1, C.pinkDeep],
    ], up(4, 21)) +
    lin("Iwan", [
      [0, C.archDeep],
      [0.55, C.arch],
      [1, C.pinkDeep],
    ], up(4, 37)) +
    lin("Lake", [
      [0, C.lakeTop],
      [0.12, C.lakeRose],
      [0.34, C.lake],
      [0.62, C.lakeMid],
      [1, C.lakeDeep],
    ], `gradientUnits="userSpaceOnUse" x1="0" y1="${n(by)}" x2="0" y2="${n(h * 0.955)}"`) +
    lin("Deep", [
      [0, C.lakeMid, 0],
      [0.3, C.lakeMid, 0.12],
      [0.62, C.lakeDeep, 0.6],
      [1, C.lakeFoot, 0.9],
    ], `gradientUnits="userSpaceOnUse" x1="0" y1="${n(by)}" x2="0" y2="${n(h * 0.965)}"`) +
    lin("Cut", [
      [0, C.lakeTop, 0.55],
      [0.3, C.lakeRose, 0.6],
      [0.65, C.lake, 0.7],
      [1, C.lakeMid, 0.85],
    ], `gradientUnits="userSpaceOnUse" x1="0" y1="${n(by)}" x2="0" y2="${n(by + 70 * u)}"`) +
    `<clipPath id="mughalJali"><path d="${arch(0, 3.5, 20, 25.4, 30.6)}"/></clipPath>` +
    `</defs>`
  );
}

/* Everything behind the boats and the birds. */
export function back(w: number, h: number): string {
  return defs(w, h) + sky(w, h) + land(w, h) + lake(w, h) + mosque(layout(w, h));
}

/* The lotus in the near corner. The scene lays it over the boats. */
export function near(w: number, h: number): string {
  return `<defs><linearGradient id="mughalPad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.pad}"/><stop offset="1" stop-color="${C.padDeep}"/></linearGradient></defs>` + pads(w, h);
}

/* The gulmohar across the top. */
export function above(w: number, h: number): string {
  return bough(w, h);
}

/* One boat at its resting place. */
export function boatAt(w: number, h: number, k: number) {
  const { s, by, span } = layout(w, h);
  const b = BOATS[k];
  const bs = s * b.size;
  return { bs, left: b.rest * w - (BOAT.wd * bs) / 2, top: by + b.lane * span - BOAT.line * bs };
}

/* How bright the evening light is in a still picture. */
export const GLOW_REST = 0.75;

/* The whole picture at rest, with its lamps low. */
export function scenery(w: number, h: number): string {
  const boats = [1, 0]
    .map((k) => {
      const { bs, left, top } = boatAt(w, h, k);
      return `<g transform="translate(${n(left)} ${n(top)})${BOATS[k].dir < 0 ? ` translate(${n(BOAT.wd * bs)} 0) scale(-1 1)` : ""}">${boat(bs, BOATS[k].canopy)}</g>`;
    })
    .join("");
  return back(w, h) + `<g opacity="${GLOW_REST}">${glow(w, h)}</g>` + swimmers(w, h) + boats + near(w, h) + above(w, h);
}
