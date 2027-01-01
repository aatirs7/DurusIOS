/* eslint-disable no-restricted-syntax -- painted illustration: hills, water and flower colours are artwork, not UI tokens. */
import { memo, useMemo, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

import type { PageKey } from "./figures";

/*
  Where each page of the garden stands (owner, 31 Dec: "the background is
  repetitive, add some more uniqueness"). One walk through a day, and every
  page a place of its own: lavender in the mist, a gate at first light, a
  cherry branch, a field of sunflowers, wheat, a pond, climbing roses, lights
  strung up at night, a wood with fireflies. The first page keeps the
  meadow, and the last is open hills for the bouquet (./bouquet). Everything stands low, or at the very top, clear of the words; what
  repeats is drawn as one path for each colour, so a page is few nodes.
*/

const f1 = (n: number) => n.toFixed(1);
/* The same "random" every time: a place does not change when it is come back to. */
const rnd = (k: number, s = 1) => {
  const x = Math.sin(k * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const mixed = (a: string, b: string, t: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("")}`;

/* An ellipse turned by `deg`, as a path. */
export function oval(x: number, y: number, rx: number, ry: number, deg = 0): string {
  const a = (deg * Math.PI) / 180;
  const dx = Math.cos(a) * rx;
  const dy = Math.sin(a) * rx;
  return `M${f1(x - dx)} ${f1(y - dy)}A${f1(rx)} ${f1(ry)} ${f1(deg)} 1 0 ${f1(x + dx)} ${f1(y + dy)}A${f1(rx)} ${f1(ry)} ${f1(deg)} 1 0 ${f1(x - dx)} ${f1(y - dy)}Z`;
}
/* Petals around a middle. */
export function petals(x: number, y: number, r: number, n: number, wide: number, rot = 0, flat = 1): string {
  return Array.from({ length: n }, (_, k) => {
    const a = rot + (k * 360) / n;
    const t = (a * Math.PI) / 180;
    return oval(x + Math.cos(t) * r * 0.58, y + Math.sin(t) * r * 0.58 * flat, r * 0.44, r * wide, a);
  }).join("");
}
function ridge(w: number, h: number, base: number, high: number, waves: number, seed: number): string {
  let d = `M-2 ${f1(h + 30)}`;
  for (let k = 0; k <= 26; k++) {
    const x = (k / 26) * (w + 4) - 2;
    const t = (k / 26) * Math.PI * 2 * waves;
    d += `L${f1(x)} ${f1(base - high * (0.5 + 0.34 * Math.sin(t + seed) + 0.16 * Math.sin(t * 2.3 + seed * 2)))}`;
  }
  return `${d}L${f1(w + 2)} ${f1(h + 30)}Z`;
}
const blade = (x: number, y: number, tall: number, lean: number) => `M${f1(x)} ${f1(y)}Q${f1(x + lean * 0.2)} ${f1(y - tall * 0.6)} ${f1(x + lean)} ${f1(y - tall)}`;

type Tone = (c: string) => string;
type Draw = { w: number; h: number; u: number; c: Tone; id: string; dark: boolean };

function Land({ d, top, low, from, h, w, id }: { d: string; top: string; low: string; /* Where its crest is, of the height. */ from: number; w: number; h: number; id: string }) {
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1={h * from} x2="0" y2={h} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={low} />
        </LinearGradient>
      </Defs>
      <Path d={d} fill={`url(#${id})`} />
    </>
  );
}
function Glow({ x, y, r, color, o, id }: { x: number; y: number; r: number; color: string; o: number; id: string }) {
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={o} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={x} cy={y} r={r} fill={`url(#${id})`} />
    </>
  );
}
/* Soft, long clouds or mist. */
function Haze({ at, color, o }: { at: [number, number, number, number][]; color: string; o: number }) {
  return (
    <>
      {at.map(([x, y, rx, ry], k) => (
        <G key={k} opacity={o}>
          <Ellipse cx={x} cy={y} rx={rx} ry={ry} fill={color} opacity={0.5} />
          <Ellipse cx={x + rx * 0.2} cy={y - ry * 0.45} rx={rx * 0.62} ry={ry * 0.9} fill={color} opacity={0.5} />
          <Ellipse cx={x - rx * 0.28} cy={y - ry * 0.2} rx={rx * 0.5} ry={ry * 0.8} fill={color} opacity={0.5} />
        </G>
      ))}
    </>
  );
}
const birds = (at: [number, number, number][]) => at.map(([x, y, s]) => `M${f1(x - s)} ${f1(y - s * 0.3)}Q${f1(x - s * 0.4)} ${f1(y - s * 0.6)} ${f1(x)} ${f1(y)}Q${f1(x + s * 0.4)} ${f1(y - s * 0.6)} ${f1(x + s)} ${f1(y - s * 0.3)}`).join("");

/* ---------- Lavender in the mist ---------- */
function lavender(w: number, h: number, u: number, n: number, low: number, high: number, s: number) {
  let stems = "";
  const buds = ["", ""];
  for (let k = 0; k < n; k++) {
    const x = ((k + rnd(k, s) * 0.9) / n) * w;
    const tall = h * (low + (high - low) * rnd(k, s + 1)) * (0.82 + 0.36 * Math.abs(x / w - 0.5));
    const lean = (rnd(k, s + 2) - 0.5) * 22 * u;
    stems += blade(x, h + 4, tall, lean);
    for (let b = 0; b < 8; b++) {
      const q = b / 8;
      const bx = x + lean * (1 - q * 0.34);
      const by = h + 4 - tall + q * 46 * u;
      const r = (2.1 + 2.6 * Math.sin(Math.PI * (0.18 + q * 0.72))) * u;
      buds[(b + k) % 2] += oval(bx - r * 0.75, by, r * 1.15, r * 0.8, 32) + oval(bx + r * 0.75, by + r * 0.6, r * 1.15, r * 0.8, -32);
    }
  }
  return { stems, buds };
}
const Lavender = {
  back: ({ w, h, c, id }: Draw) => (
    <>
      <Land d={ridge(w, h, h * 0.77, h * 0.09, 1, 0.6)} top={c("#8D7FB4")} low={c("#C69DB4")} from={0.68} w={w} h={h} id={`${id}a`} />
      <Land d={ridge(w, h, h * 0.83, h * 0.06, 1.5, 2.6)} top={c("#6F639F")} low={c("#9A80B2")} from={0.77} w={w} h={h} id={`${id}b`} />
    </>
  ),
  mist: ({ w, h, c }: Draw) => <Haze at={[[w * 0.2, h * 0.775, w * 0.34, h * 0.014], [w * 0.8, h * 0.755, w * 0.4, h * 0.016]]} color={c("#F3DCE6")} o={0.5} />,
  low: ({ w, h, c }: Draw) => <Haze at={[[w * 0.62, h * 0.832, w * 0.5, h * 0.013], [w * 0.05, h * 0.845, w * 0.3, h * 0.012]]} color={c("#F3DCE6")} o={0.42} />,
  front: ({ w, h, u, c }: Draw) => {
    const a = lavender(w, h, u, 24, 0.1, 0.16, 3);
    return (
      <>
        <Path d={a.stems} stroke={c("#5A6A5E")} strokeWidth={1.4 * u} fill="none" />
        <Path d={a.buds[0]} fill={c("#7B69B4")} />
        <Path d={a.buds[1]} fill={c("#8E7BC4")} />
      </>
    );
  },
  near: ({ w, h, u, c }: Draw) => {
    const b = lavender(w, h, u * 1.25, 15, 0.07, 0.15, 9);
    return (
      <>
        <Path d={b.stems} stroke={c("#4D6650")} strokeWidth={1.8 * u} fill="none" />
        <Path d={b.buds[0]} fill={c("#A48FDB")} />
        <Path d={b.buds[1]} fill={c("#C3B0EE")} />
      </>
    );
  },
};

/* ---------- A gate at first light ---------- */
const Gate = {
  sky: ({ w, h, u, c }: Draw) => (
    <>
      <Haze at={[[w * 0.16, h * 0.17, w * 0.2, h * 0.011], [w * 0.86, h * 0.195, w * 0.17, h * 0.01]]} color={c("#FFF4EC")} o={0.6} />
      <Path d={birds([[w * 0.66, h * 0.165, 8 * u], [w * 0.73, h * 0.15, 6 * u], [w * 0.58, h * 0.148, 5 * u]])} stroke={c("#5F6690")} strokeWidth={1.5 * u} strokeLinecap="round" fill="none" />
    </>
  ),
  back: ({ w, h, u, c, id }: Draw) => {
    const x = w * 0.79;
    const y = h * 0.818;
    const gw = 31 * u;
    const gh = 74 * u;
    return (
      <>
        <Land d={ridge(w, h, h * 0.79, h * 0.08, 1, 3.4)} top={c("#A9B8C8")} low={c("#DCD5C8")} from={0.71} w={w} h={h} id={`${id}a`} />
        <Glow x={x} y={y - gh * 0.5} r={92 * u} color="#FFF1C4" o={0.95} id={`${id}g`} />
        <Land d={ridge(w, h, h * 0.84, h * 0.045, 1, 5.2)} top={c("#8DB08A")} low={c("#B9CF9C")} from={0.79} w={w} h={h} id={`${id}b`} />
        {/* The hedge, the arch in it, and the leaves over the arch. */}
        <Path d={Array.from({ length: 15 }, (_, k) => oval(x + (k - 7) * 14 * u + (k > 7 ? 14 : k < 7 ? -14 : 400) * u, y - (9 + rnd(k, 4) * 8) * u, 15 * u, (19 + rnd(k, 5) * 8) * u)).join("")} fill={c("#6C9468")} />
        <Path d={`M${f1(x - gw)} ${f1(y + 8 * u)}V${f1(y - gh * 0.56)}A${f1(gw)} ${f1(gw)} 0 0 1 ${f1(x + gw)} ${f1(y - gh * 0.56)}V${f1(y + 8 * u)}`} stroke={c("#FBF3E6")} strokeWidth={6 * u} fill="none" />
        <Path d={Array.from({ length: 21 }, (_, k) => {
          const a = Math.PI * (1 + k / 20);
          return oval(x + Math.cos(a) * gw, y - gh * 0.56 + Math.sin(a) * gw, (5 + rnd(k, 6) * 4) * u, (4 + rnd(k, 7) * 3) * u, k * 31);
        }).join("")} fill={c("#7FA872")} />
        <Path d={Array.from({ length: 10 }, (_, k) => {
          const a = Math.PI * (1.04 + k / 10.6);
          return petals(x + Math.cos(a) * gw, y - gh * 0.56 + Math.sin(a) * gw, (5.4 + rnd(k, 8) * 2) * u, 5, 0.3, k * 23);
        }).join("")} fill={c("#F6B9C4")} />
        {/* The way to it. */}
        <Path d={`M${f1(x - gw * 0.7)} ${f1(y + 6 * u)}C${f1(x - gw)} ${f1(h * 0.87)} ${f1(w * 0.36)} ${f1(h * 0.87)} ${f1(w * 0.22)} ${f1(h + 8)}H${f1(w * 0.72)}C${f1(w * 0.7)} ${f1(h * 0.91)} ${f1(x + gw * 0.9)} ${f1(h * 0.87)} ${f1(x + gw * 0.7)} ${f1(y + 6 * u)}Z`} fill={c("#F4E6CB")} opacity={0.92} />
      </>
    );
  },
  front: ({ w, h, u, c }: Draw) => {
    /* Daisies on both sides of the path, larger the nearer. */
    const at = Array.from({ length: 24 }, (_, k) => {
      const left = k % 3 !== 0;
      const q = rnd(k, 11);
      const y = h * (0.885 + 0.1 * q);
      return { x: left ? w * (0.01 + rnd(k, 12) * (0.3 - 0.12 * q)) : w * (0.8 + rnd(k, 12) * 0.2), y, r: (6 + 8 * q) * u, k };
    }).sort((a, b) => a.y - b.y);
    return (
      <>
        <Path d={at.map((d) => blade(d.x, d.y + 46 * u, 46 * u, 0)).join("")} stroke={c("#6E9A58")} strokeWidth={1.8 * u} fill="none" />
        <Path d={at.map((d) => petals(d.x, d.y, d.r, 9, 0.19, d.k * 17, 0.86)).join("")} fill={c("#FFFDF6")} />
        <Path d={at.map((d) => oval(d.x, d.y, d.r * 0.3, d.r * 0.27)).join("")} fill={c("#F0B94A")} />
      </>
    );
  },
};

/* ---------- A cherry branch over tulips ---------- */
const TULIP = ["#F08A9B", "#F7C35F", "#FBF1E4", "#B98AD8"];
const Cherry = {
  sky: ({ w, h, c }: Draw) => <Haze at={[[w * 0.18, h * 0.175, w * 0.22, h * 0.012]]} color={c("#FFFFFF")} o={0.7} />,
  branch: ({ w, h, u, c }: Draw) => {
    const limb = [[1.02, 0.15], [0.9, 0.168], [0.79, 0.158], [0.69, 0.176], [0.6, 0.17]];
    const at = Array.from({ length: 19 }, (_, k) => {
      const q = (k / 19) * 3.99;
      const i = Math.floor(q);
      const t = q - i;
      return { x: w * (limb[i][0] * (1 - t) + limb[i + 1][0] * t) + (rnd(k, 2) - 0.5) * 22 * u, y: h * (limb[i][1] * (1 - t) + limb[i + 1][1] * t) + (rnd(k, 3) - 0.5) * 34 * u, r: (7.5 + rnd(k, 4) * 5) * u, k };
    });
    return (
      <>
        <Path d={`M${limb.map(([x, y]) => `${f1(x * w)} ${f1(y * h)}`).join("L")}M${f1(w * 0.84)} ${f1(h * 0.163)}L${f1(w * 0.76)} ${f1(h * 0.197)}`} stroke={c("#7A5548")} strokeWidth={4 * u} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        <Path d={at.filter((_, k) => k % 2).map((d) => petals(d.x, d.y, d.r, 5, 0.32, d.k * 27)).join("")} fill={c("#F6BFCD")} />
        <Path d={at.filter((_, k) => k % 2 === 0).map((d) => petals(d.x, d.y, d.r, 5, 0.32, d.k * 27)).join("")} fill={c("#FFE3E9")} />
        <Path d={at.map((d) => oval(d.x, d.y, d.r * 0.17, d.r * 0.17)).join("")} fill={c("#D9647F")} />
      </>
    );
  },
  back: ({ w, h, c, id }: Draw) => (
    <>
      <Land d={ridge(w, h, h * 0.8, h * 0.07, 1, 1.2)} top={c("#9CC3C4")} low={c("#CFE3CF")} from={0.73} w={w} h={h} id={`${id}a`} />
      <Land d={ridge(w, h, h * 0.87, h * 0.05, 1.4, 4)} top={c("#8DBB7B")} low={c("#6E9F5E")} from={0.81} w={w} h={h} id={`${id}b`} />
    </>
  ),
  /* The far ones and the near ones, so the wind reaches them one after the other. */
  front: (d: Draw) => Cherry.tulips(d, 0),
  near: (d: Draw) => Cherry.tulips(d, 1),
  tulips: ({ w, h, u, c }: Draw, half: number): ReactNode => {
    const at = Array.from({ length: 22 }, (_, k) => {
      const q = k / 22;
      const s = (0.62 + 0.62 * q) * u;
      return { x: ((k * 0.618034 + 0.07) % 1) * w, y: h * (0.875 + 0.085 * q) - rnd(k, 5) * 12 * u, s, col: (k * 3 + (k >> 2)) % 4 };
    }).slice(half ? 11 : 0, half ? 22 : 11);
    const cup = (x: number, y: number, s: number) => `M${f1(x - 11 * s)} ${f1(y - 13 * s)}Q${f1(x - 6 * s)} ${f1(y - 9 * s)} ${f1(x - 4 * s)} ${f1(y - 17 * s)}Q${f1(x)} ${f1(y - 20 * s)} ${f1(x + 4 * s)} ${f1(y - 17 * s)}Q${f1(x + 6 * s)} ${f1(y - 9 * s)} ${f1(x + 11 * s)} ${f1(y - 13 * s)}C${f1(x + 14 * s)} ${f1(y + 6 * s)} ${f1(x + 6 * s)} ${f1(y + 10 * s)} ${f1(x)} ${f1(y + 10 * s)}C${f1(x - 6 * s)} ${f1(y + 10 * s)} ${f1(x - 14 * s)} ${f1(y + 6 * s)} ${f1(x - 11 * s)} ${f1(y - 13 * s)}Z`;
    const mid = (x: number, y: number, s: number) => `M${f1(x)} ${f1(y - 18 * s)}C${f1(x + 9 * s)} ${f1(y - 6 * s)} ${f1(x + 6 * s)} ${f1(y + 8 * s)} ${f1(x)} ${f1(y + 9 * s)}C${f1(x - 6 * s)} ${f1(y + 8 * s)} ${f1(x - 9 * s)} ${f1(y - 6 * s)} ${f1(x)} ${f1(y - 18 * s)}Z`;
    return (
      <>
        <Path d={at.map((t) => blade(t.x, t.y + 96 * u, 88 * u, 0)).join("")} stroke={c("#4F8A4C")} strokeWidth={2.4 * u} fill="none" />
        <Path d={at.map((t) => `M${f1(t.x)} ${f1(t.y + 62 * t.s)}Q${f1(t.x - 17 * t.s)} ${f1(t.y + 36 * t.s)} ${f1(t.x - 13 * t.s)} ${f1(t.y + 16 * t.s)}Q${f1(t.x - 4 * t.s)} ${f1(t.y + 34 * t.s)} ${f1(t.x)} ${f1(t.y + 62 * t.s)}`).join("")} fill={c("#6BA45E")} />
        {TULIP.map((col, k) => (
          <G key={col}>
            <Path d={at.filter((t) => t.col === k).map((t) => cup(t.x, t.y, t.s)).join("")} fill={c(mixed(col, "#7A3050", 0.16))} />
            <Path d={at.filter((t) => t.col === k).map((t) => mid(t.x, t.y, t.s)).join("")} fill={c(col)} />
          </G>
        ))}
      </>
    );
  },
};

/* ---------- Sunflowers to the horizon ---------- */
const Sunflowers = {
  sky: ({ w, h, c }: Draw) => <Haze at={[[w * 0.24, h * 0.16, w * 0.2, h * 0.014], [w * 0.8, h * 0.178, w * 0.24, h * 0.015]]} color={c("#FFFFFF")} o={0.75} />,
  back: ({ w, h, u, c, id }: Draw) => {
    /* Row after row, each nearer one larger and further apart. */
    const rows = Array.from({ length: 6 }, (_, r) => {
      const y = h * (0.785 + 0.0125 * r + 0.0026 * r * r);
      const s = (2.6 + 1.9 * r) * u;
      const gap = s * 2.35;
      return Array.from({ length: Math.ceil(w / gap) + 1 }, (_, k) => ({ x: k * gap + (r % 2) * gap * 0.5 + (rnd(k, r) - 0.5) * s * 0.7, y: y + (rnd(k, r + 9) - 0.5) * s * 0.7, s }));
    }).flat();
    return (
      <>
        <Land d={ridge(w, h, h * 0.785, h * 0.05, 1, 2.2)} top={c("#86AFC0")} low={c("#B8D0B4")} from={0.735} w={w} h={h} id={`${id}a`} />
        <Land d={`M-2 ${f1(h * 0.78)}H${f1(w + 2)}V${f1(h + 30)}H-2Z`} top={c("#A9B65C")} low={c("#587F3C")} from={0.78} w={w} h={h} id={`${id}b`} />
        <Path d={rows.map((d) => oval(d.x, d.y, d.s * 1.1, d.s * 0.9)).join("")} fill={c("#F3BE45")} />
        <Path d={rows.map((d) => oval(d.x, d.y, d.s * 0.46, d.s * 0.4)).join("")} fill={c("#6B4423")} />
      </>
    );
  },
  front: (d: Draw) => Sunflowers.heads(d, 0),
  near: (d: Draw) => Sunflowers.heads(d, 1),
  heads: ({ w, h, u, c }: Draw, half: number): ReactNode => {
    const at = [[0.1, 0.895, 30], [0.33, 0.915, 24], [0.9, 0.89, 31], [0.7, 0.92, 24], [0.5, 0.965, 26], [0.2, 0.975, 30], [0.82, 0.985, 28]].slice(half ? 4 : 0, half ? 7 : 4).map(([x, y, r]) => ({ x: x * w, y: y * h, r: r * u }));
    return (
      <>
        <Path d={at.map((d) => blade(d.x, d.y + 130 * u, 130 * u, 0)).join("")} stroke={c("#4F7E3A")} strokeWidth={4 * u} fill="none" />
        <Path d={at.map((d) => oval(d.x - d.r * 0.8, d.y + d.r * 1.5, d.r * 0.72, d.r * 0.34, 28) + oval(d.x + d.r * 0.8, d.y + d.r * 1.7, d.r * 0.72, d.r * 0.34, -28)).join("")} fill={c("#6C9C4A")} />
        {at.map((d, k) => (
          <G key={k}>
            <Path d={petals(d.x, d.y, d.r * 1.12, 15, 0.13, 12)} fill={c("#E39F2E")} />
            <Path d={petals(d.x, d.y, d.r, 15, 0.13)} fill={c("#F8CB55")} />
            <Circle cx={d.x} cy={d.y} r={d.r * 0.42} fill={c("#5A371D")} />
            <Path d={Array.from({ length: 22 }, (_, i) => oval(d.x + Math.cos(i * 2.4) * d.r * 0.08 * Math.sqrt(i), d.y + Math.sin(i * 2.4) * d.r * 0.08 * Math.sqrt(i), d.r * 0.026, d.r * 0.026)).join("")} fill={c("#B07A3C")} />
          </G>
        ))}
      </>
    );
  },
};

/* ---------- Wheat, and one old tree ---------- */
const Wheat = {
  back: ({ w, h, u: full, c, id, dark }: Draw) => {
    /* Small and low, under the note. */
    const u = full * 0.72;
    const x = w * 0.15;
    const y = h * 0.806;
    return (
      <>
        {/* Only by day: at night it would read as a moon. */}
        {dark ? null : <Glow x={w * 0.84} y={h * 0.17} r={w * 0.3} color="#FFF6D0" o={0.9} id={`${id}s`} />}
        <Land d={ridge(w, h, h * 0.79, h * 0.06, 1, 5.4)} top={c("#B7B48A")} low={c("#DCCB90")} from={0.73} w={w} h={h} id={`${id}a`} />
        <Land d={ridge(w, h, h * 0.82, h * 0.06, 1, 0.9)} top={c("#9FAE66")} low={c("#D9BE6A")} from={0.765} w={w} h={h} id={`${id}b`} />
        <Path d={`M${f1(x - 5 * u)} ${f1(y + 10 * u)}Q${f1(x - 1 * u)} ${f1(y - 16 * u)} ${f1(x - 14 * u)} ${f1(y - 34 * u)}M${f1(x + 3 * u)} ${f1(y + 10 * u)}Q${f1(x)} ${f1(y - 18 * u)} ${f1(x + 15 * u)} ${f1(y - 38 * u)}`} stroke={c("#6B5138")} strokeWidth={6 * u} strokeLinecap="round" fill="none" />
        <Path d={Array.from({ length: 17 }, (_, k) => oval(x + (rnd(k, 1) - 0.5) * 74 * u, y - (38 + rnd(k, 2) * 26) * u, (13 + rnd(k, 3) * 7) * u, (9 + rnd(k, 4) * 5) * u)).join("")} fill={c("#6E8A52")} />
        <Path d={Array.from({ length: 12 }, (_, k) => oval(x + 5 * u + (rnd(k, 5) - 0.5) * 62 * u, y - (47 + rnd(k, 6) * 20) * u, (8 + rnd(k, 7) * 5) * u, (5 + rnd(k, 8) * 3) * u)).join("")} fill={c("#93AA66")} />
      </>
    );
  },
  front: (d: Draw) => Wheat.ears(d, 0),
  near: (d: Draw) => Wheat.ears(d, 1),
  ears: ({ w, h, u, c }: Draw, half: number): ReactNode => {
    const ears = (n: number, s: number, low: number, high: number, size: number) => {
      let stalk = "";
      let grain = "";
      for (let k = 0; k < n; k++) {
        const x = ((k + rnd(k, s)) / n) * w;
        const tall = h * (low + (high - low) * rnd(k, s + 1));
        const lean = (8 + rnd(k, s + 2) * 20) * u;
        stalk += blade(x, h + 4, tall, lean);
        for (let g = 0; g < 7; g++) {
          const gx = x + lean * (1 + 0.05 * (3 - g));
          const gy = h + 4 - tall + (g * 4.6 - 8) * u * size;
          grain += oval(gx - 2.6 * u * size, gy, 4 * u * size, 1.9 * u * size, 62) + oval(gx + 2.6 * u * size, gy, 4 * u * size, 1.9 * u * size, 118);
        }
      }
      return { stalk, grain };
    };
    const a = half ? ears(22, 7, 0.06, 0.125, 1.2) : ears(34, 2, 0.1, 0.145, 0.9);
    return (
      <>
        <Path d={a.stalk} stroke={c(half ? "#C79B45" : "#B98F3C")} strokeWidth={(half ? 1.9 : 1.5) * u} fill="none" />
        <Path d={a.grain} fill={c(half ? "#F2CC74" : "#D3A548")} />
      </>
    );
  },
};

/* ---------- A pond at sunset ---------- */
const Pond = {
  sky: ({ w, h, u, c }: Draw) => <Path d={birds([[w * 0.2, h * 0.17, 7 * u], [w * 0.29, h * 0.155, 9 * u], [w * 0.38, h * 0.175, 6 * u]])} stroke={c("#6A4A70")} strokeWidth={1.5 * u} strokeLinecap="round" fill="none" />,
  /* The light lying on the water. */
  light: ({ w, h, u, c }: Draw) => {
    const y = h * 0.8;
    return (
      <Path d={Array.from({ length: 24 }, (_, k) => {
        const q = k / 24;
        return oval(w * 0.5 + (rnd(k, 3) - 0.5) * w * (0.16 + 0.6 * q), y + 4 * u + q * h * 0.17, (10 + 26 * rnd(k, 4)) * u, (0.8 + 1.1 * q) * u);
      }).join("")} fill={c("#FFE9CF")} opacity={0.6} />
    );
  },
  back: ({ w, h, c, id }: Draw) => {
    const y = h * 0.8;
    return (
      <>
        <Land d={ridge(w, h, y + 4, h * 0.055, 1, 4.4)} top={c("#8B6C9C")} low={c("#B88CA6")} from={0.74} w={w} h={h} id={`${id}a`} />
        <Land d={`M-2 ${f1(y)}H${f1(w + 2)}V${f1(h + 30)}H-2Z`} top={c("#F0B7A6")} low={c("#5F5C94")} from={0.8} w={w} h={h} id={`${id}b`} />
      </>
    );
  },
  front: ({ w, h, u, c }: Draw) => {
    const pads = [[0.24, 0.872, 24], [0.79, 0.862, 21], [0.62, 0.845, 13], [0.38, 0.843, 12], [0.12, 0.925, 32], [0.9, 0.93, 34], [0.34, 0.965, 32], [0.69, 0.972, 34]].map(([x, y, r]) => ({ x: x * w, y: y * h, r: r * u }));
    const lotus = [pads[0], pads[1], pads[4], pads[5]];
    return (
      <>
        {/* Each pad with its cut, lying flat. */}
        <Path d={pads.map((p) => `M${f1(p.x)} ${f1(p.y)}L${f1(p.x + p.r * 0.94)} ${f1(p.y - p.r * 0.12)}A${f1(p.r)} ${f1(p.r * 0.36)} 0 1 0 ${f1(p.x + p.r * 0.72)} ${f1(p.y + p.r * 0.25)}Z`).join("")} fill={c("#5E8C6C")} />
        <Path d={pads.map((p) => `M${f1(p.x)} ${f1(p.y)}L${f1(p.x - p.r * 0.8)} ${f1(p.y - p.r * 0.08)}M${f1(p.x)} ${f1(p.y)}L${f1(p.x - p.r * 0.3)} ${f1(p.y + p.r * 0.26)}M${f1(p.x)} ${f1(p.y)}L${f1(p.x - p.r * 0.1)} ${f1(p.y - p.r * 0.3)}`).join("")} stroke={c("#86B08A")} strokeWidth={1 * u} fill="none" />
        {[["#E88FA9", 5, 1], ["#FBC9D4", 3, 0.86], ["#FFF0EE", 1, 0.72]].map(([col, n, s]) => (
          <Path
            key={col}
            d={lotus.map((p) => Array.from({ length: Number(n) }, (_, k) => {
              const a = -90 + (k - (Number(n) - 1) / 2) * 30;
              const t = (a * Math.PI) / 180;
              const r = p.r * 0.5 * Number(s);
              return oval(p.x + Math.cos(t) * r, p.y - 3 * u + Math.sin(t) * r, r, r * 0.42, a);
            }).join("")).join("")}
            fill={c(String(col))}
          />
        ))}
      </>
    );
  },
  near: ({ w, h, u, c }: Draw) => {
    const reed = (x0: number, n: number, s: number) => Array.from({ length: n }, (_, k) => ({ x: x0 * w + (rnd(k, s) - 0.5) * 46 * u, tall: h * (0.15 + rnd(k, s + 1) * 0.1), lean: (rnd(k, s + 2) - 0.5) * 20 * u }));
    const reeds = [...reed(0.035, 6, 20), ...reed(0.965, 6, 30)];
    return (
      <>
        <Path d={reeds.map((r) => blade(r.x, h + 4, r.tall, r.lean)).join("")} stroke={c("#4C6B58")} strokeWidth={2.2 * u} fill="none" />
        <Path d={reeds.filter((_, k) => k % 2 === 0).map((r) => oval(r.x + r.lean, h + 4 - r.tall + 10 * u, 4 * u, 14 * u)).join("")} fill={c("#7A4A3A")} />
      </>
    );
  },
};

/* ---------- Roses climbing both sides ---------- */
export function rose(x: number, y: number, r: number): [string, string, string] {
  const ring = (n: number, d: number, s: number, t: number) => Array.from({ length: n }, (_, k) => oval(x + Math.cos(t + (k * Math.PI * 2) / n) * r * d, y + Math.sin(t + (k * Math.PI * 2) / n) * r * d, r * s, r * s * 0.86, k * 72)).join("");
  return [ring(6, 0.56, 0.48, 0.2), ring(5, 0.33, 0.37, 0.7), ring(3, 0.13, 0.22, 0.1)];
}
const ROSES = [["#DB7F95", "#EBA0B0", "#C25F7C"], ["#F3C9A8", "#FBE0C6", "#DFA27C"], ["#F4E4E4", "#FFF7F4", "#E3BFC4"]];
const Roses = {
  back: ({ w, h, u, c, id }: Draw) => (
    <>
      <Glow x={w * 0.5} y={h * 0.84} r={w * 0.62} color="#FFEBC8" o={0.75} id={`${id}g`} />
      <Land d={ridge(w, h, h * 0.86, h * 0.05, 1, 3)} top={c("#A98AA0")} low={c("#8AA07A")} from={0.81} w={w} h={h} id={`${id}a`} />
      <Path d={Array.from({ length: 26 }, (_, k) => oval((k / 25) * w, h * (0.9 + 0.035 * rnd(k, 1)) + Math.sin((k / 25) * Math.PI) * 14 * u, 27 * u, 25 * u)).join("")} fill={c("#5F8258")} />
    </>
  ),
  front: ({ w, h, u, c }: Draw) => {
    /* Up each edge, kept within the margin beside the words. */
    const side = [0, 1].flatMap((s) => Array.from({ length: 10 }, (_, k) => {
      const q = k / 9;
      const in_ = (4 + 9 * rnd(k, s + 3) + (1 - q) * 8) * u;
      return { x: s ? w - in_ : in_, y: h * (0.9 - 0.62 * q), r: (13 - 5.5 * q + rnd(k, s + 5) * 2) * u, col: (k + s) % 3 };
    }));
    const low = Array.from({ length: 17 }, (_, k) => ({ x: ((k * 0.618034 + 0.03) % 1) * w, y: h * (0.9 + 0.085 * (k / 17)) + Math.abs(((k * 0.618034 + 0.03) % 1) - 0.5) * -26 * u, r: (13 + 8 * (k / 17)) * u, col: (k * 2 + (k >> 1)) % 3 }));
    const vine = (s: number) => `M${f1(s ? w - 12 * u : 12 * u)} ${f1(h)}${Array.from({ length: 12 }, (_, k) => `L${f1((s ? w : 0) + (s ? -1 : 1) * (8 + 6 * Math.sin(k * 1.7)) * u)} ${f1(h * (0.94 - 0.06 * k))}`).join("")}`;
    const all = [...side, ...low];
    return (
      <>
        <Path d={vine(0) + vine(1)} stroke={c("#5A7650")} strokeWidth={2.6 * u} strokeLinejoin="round" fill="none" />
        <Path d={all.map((r, k) => oval(r.x - r.r, r.y + r.r * 0.7, r.r * 0.62, r.r * 0.32, 30 + k * 9) + oval(r.x + r.r, r.y - r.r * 0.6, r.r * 0.62, r.r * 0.32, 210 - k * 7)).join("")} fill={c("#6F9765")} />
        {ROSES.map((col, k) => {
          const parts = all.filter((r) => r.col === k).map((r) => rose(r.x, r.y, r.r));
          return (
            <G key={k}>
              {[0, 1, 2].map((i) => (
                <Path key={i} d={parts.map((p) => p[i]).join("")} fill={c(col[i])} />
              ))}
            </G>
          );
        })}
      </>
    );
  },
};

/* ---------- Lights strung up at night ---------- */
const Lights = {
  string: ({ w, h, u, id }: Draw) => {
    const sag = (x: number) => h * (h < 700 ? 0.118 : 0.138) + Math.abs(Math.sin((x / w) * 2 * Math.PI)) * h * 0.022;
    const bulbs = Array.from({ length: 15 }, (_, k) => (k - 0.5) * (w / 13));
    return (
      <>
        <Path d={Array.from({ length: 53 }, (_, k) => `${k ? "L" : "M"}${f1((k / 40 - 0.15) * w)} ${f1(sag((k / 40 - 0.15) * w))}`).join("")} stroke="#8A83B8" strokeWidth={1.4 * u} fill="none" />
        {bulbs.map((x, k) => (
          <Glow key={k} x={x} y={sag(x) + 8 * u} r={19 * u} color={["#FFD98A", "#F8B9C6", "#FFF2C8"][k % 3]} o={0.75} id={`${id}l${k}`} />
        ))}
        <Path d={bulbs.map((x) => oval(x, sag(x) + 8 * u, 3.6 * u, 4.8 * u)).join("")} fill="#FFF3D2" />
      </>
    );
  },
  back: ({ w, h, u, c, id }: Draw) => {
    return (
      <>
        <Land d={ridge(w, h, h * 0.86, h * 0.06, 1, 1.8)} top={c("#3A3A78")} low={c("#272A5E")} from={0.8} w={w} h={h} id={`${id}a`} />
        <Path d={Array.from({ length: 20 }, (_, k) => oval((k / 19) * w, h * (0.905 + 0.02 * rnd(k, 2)), 30 * u, 28 * u)).join("")} fill={c("#26325C")} />
      </>
    );
  },
  front: ({ w, h, u, c, id }: Draw) => {
    /* Lanterns standing among white night flowers (near). */
    const lamps = [[0.13, 0.915, 1.05], [0.87, 0.905, 1.15], [0.73, 0.955, 0.8], [0.3, 0.962, 0.8]].map(([x, y, s]) => ({ x: x * w, y: y * h, s: s * u }));
    return (
      <>
        {lamps.map((l, k) => (
          <G key={k}>
            <Glow x={l.x} y={l.y} r={74 * l.s} color="#FFCF7A" o={0.55} id={`${id}w${k}`} />
            <Path d={`M${f1(l.x - 11 * l.s)} ${f1(l.y - 16 * l.s)}L${f1(l.x)} ${f1(l.y - 29 * l.s)}L${f1(l.x + 11 * l.s)} ${f1(l.y - 16 * l.s)}ZM${f1(l.x - 13 * l.s)} ${f1(l.y + 19 * l.s)}H${f1(l.x + 13 * l.s)}V${f1(l.y + 25 * l.s)}H${f1(l.x - 13 * l.s)}Z`} fill={c("#8C6A3A")} />
            <Path d={`M${f1(l.x - 10 * l.s)} ${f1(l.y - 16 * l.s)}H${f1(l.x + 10 * l.s)}L${f1(l.x + 12 * l.s)} ${f1(l.y + 19 * l.s)}H${f1(l.x - 12 * l.s)}Z`} fill="#FFDD94" />
            <Path d={oval(l.x, l.y + 6 * l.s, 4 * l.s, 9 * l.s)} fill="#FFF8E0" />
            <Path d={`M${f1(l.x - 4 * l.s)} ${f1(l.y - 16 * l.s)}L${f1(l.x - 5 * l.s)} ${f1(l.y + 19 * l.s)}M${f1(l.x + 4 * l.s)} ${f1(l.y - 16 * l.s)}L${f1(l.x + 5 * l.s)} ${f1(l.y + 19 * l.s)}`} stroke={c("#8C6A3A")} strokeWidth={1.3 * l.s} fill="none" />
          </G>
        ))}
      </>
    );
  },
  near: ({ w, h, u, c }: Draw) => {
    const at = Array.from({ length: 30 }, (_, k) => ({ x: ((k * 0.618034 + 0.01) % 1) * w, y: h * (0.9 + 0.09 * (k / 30)), r: (6 + 7 * (k / 30)) * u, k }));
    return (
      <>
        <Path d={at.map((d) => blade(d.x, h + 6, h + 6 - d.y, 0)).join("")} stroke={c("#3F5C6A")} strokeWidth={1.7 * u} fill="none" />
        <Path d={at.map((d) => petals(d.x, d.y, d.r, 5, 0.26, d.k * 31, 0.9)).join("")} fill={c("#E9E6FA")} />
        <Path d={at.map((d) => oval(d.x, d.y, d.r * 0.2, d.r * 0.2)).join("")} fill={c("#F7D27C")} />
      </>
    );
  },
};

/* ---------- A wood with fireflies ---------- */
const Wood = {
  back: ({ w, h, u, c, id }: Draw) => {
    const pine = (x: number, y: number, t: number) => Array.from({ length: 5 }, (_, k) => {
      const q = k / 5;
      const half = t * (0.07 + 0.17 * q);
      const top = y - t + t * 0.86 * q * 0.92;
      return `M${f1(x)} ${f1(top)}L${f1(x + half)} ${f1(top + t * 0.27)}Q${f1(x)} ${f1(top + t * 0.22)} ${f1(x - half)} ${f1(top + t * 0.27)}Z`;
    }).join("");
    const line = (n: number, s: number, y: number, low: number, high: number) => Array.from({ length: n }, (_, k) => {
      const x = (k + rnd(k, s) * 0.8) / n;
      /* Taller to the sides, so the middle stays open. */
      return pine(x * w, h * y, h * (low + (high - low) * Math.pow(Math.abs(x - 0.5) * 2, 1.6)) * (0.85 + 0.3 * rnd(k, s + 1)));
    }).join("");
    return (
      <>
        <Glow x={w * 0.5} y={h * 0.83} r={w * 0.6} color="#9FE0C0" o={0.34} id={`${id}g`} />
        <Path d={line(17, 3, 0.865, 0.07, 0.17)} fill={c("#2A6A6B")} />
        <Path d={line(11, 8, 0.91, 0.07, 0.25)} fill={c("#1B4D55")} />
        <Land d={ridge(w, h, h * 0.91, h * 0.03, 1, 0.5)} top={c("#1F5A52")} low={c("#123A3E")} from={0.88} w={w} h={h} id={`${id}a`} />
      </>
    );
  },
  front: ({ w, h, u, c }: Draw) => {
    /* Ferns from both corners; the bluebells between them are nearer. */
    const fern = (x: number, dir: number, tall: number, bend: number) => Array.from({ length: 13 }, (_, k) => {
      const q = (k + 1) / 13;
      const px = x + dir * bend * q * q;
      const py = h + 4 - tall * q;
      const s = (1 - q * 0.82) * 24 * u;
      return oval(px - s * 0.5, py - s * 0.16, s * 0.56, s * 0.17, 24 + dir * 26 * q) + oval(px + s * 0.5, py - s * 0.16, s * 0.56, s * 0.17, -24 + dir * 26 * q);
    }).join("");
    return (
      <>
        <Path d={fern(w * 0.08, 1, h * 0.14, 46 * u) + fern(w * 0.92, -1, h * 0.15, 46 * u)} fill={c("#3F8A68")} />
        <Path d={fern(w * 0.02, 1, h * 0.1, 64 * u) + fern(w * 0.98, -1, h * 0.1, 64 * u) + fern(w * 0.2, -1, h * 0.09, 30 * u) + fern(w * 0.8, 1, h * 0.085, 30 * u)} fill={c("#5BAA7C")} />
      </>
    );
  },
  near: ({ w, h, u, c }: Draw) => {
    const bells = Array.from({ length: 15 }, (_, k) => ({ x: w * (0.05 + 0.9 * ((k * 0.618034) % 1)), y: h * (0.915 + 0.06 * rnd(k, 4)), k }));
    return (
      <>
        <Path d={bells.map((b) => blade(b.x, h + 4, h + 4 - b.y, 7 * u)).join("")} stroke={c("#4E9272")} strokeWidth={1.6 * u} fill="none" />
        <Path d={bells.map((b) => [0, 1, 2, 3].map((i) => oval(b.x + (7 + (i % 2 ? 4 : -3)) * u, b.y + i * 7 * u, 3.6 * u, 4.8 * u, i % 2 ? -18 : 18)).join("")).join("")} fill={c("#9FB4F4")} />
      </>
    );
  },
};

/* ---------- The last page: open hills under the sunrise, kept quiet for the bouquet ---------- */
const Hills = {
  back: ({ w, h, c, id }: Draw) => (
    <>
      <Land d={ridge(w, h, h * 0.82, h * 0.06, 1, 2.2)} top={c("#E9C79C")} low={c("#F1D9A8")} from={0.76} w={w} h={h} id={`${id}a`} />
      <Land d={ridge(w, h, h * 0.89, h * 0.05, 1, 5)} top={c("#D5CF92")} low={c("#B7C987")} from={0.84} w={w} h={h} id={`${id}b`} />
    </>
  ),
  front: ({ w, h, u, c }: Draw) => (
    <>
      <Path d={Array.from({ length: 70 }, (_, k) => blade(rnd(k, 2) * w, h + 4, (16 + rnd(k, 3) * 26) * u, (rnd(k, 4) - 0.5) * 16 * u)).join("")} stroke={c("#8FAE68")} strokeWidth={1.8 * u} strokeLinecap="round" fill="none" />
      <Path d={Array.from({ length: 16 }, (_, k) => petals(rnd(k, 7) * w, h - (8 + rnd(k, 8) * 30) * u, 5.5 * u, 5, 0.3, k * 31)).join("")} fill={c("#FFF6E4")} />
    </>
  ),
};

/*
  Each place in layers, far to near, and how each one moves (owner, 31 Dec:
  "a little more dynamic, they're all very static"). Nothing is redrawn to
  move: a layer is a picture that leans, drifts or floats. `top` and `low` are
  where it begins and ends, of the height: a phone keeps a whole picture in
  memory, so the empty part of each is left out.
*/
type Move = "still" | "drift" | "hang" | "wind" | "float" | "shine";
type Layer = { draw: (d: Draw) => ReactNode; move: Move; top: number; low?: number; /* How far it goes, 1 for the usual. */ by?: number };
const sky = (draw: Layer["draw"]): Layer => ({ draw, move: "drift", top: 0.1, low: 0.24 });
const PLACES: Partial<Record<PageKey, Layer[]>> = {
  days: [
    { draw: Lavender.back, move: "still", top: 0.6 },
    { draw: Lavender.mist, move: "drift", top: 0.7, low: 0.82 },
    { draw: Lavender.low, move: "drift", top: 0.78, low: 0.88, by: -1.3 },
    { draw: Lavender.front, move: "wind", top: 0.74 },
    { draw: Lavender.near, move: "wind", top: 0.74, by: 1.4 },
  ],
  early: [sky(Gate.sky), { draw: Gate.back, move: "still", top: 0.62 }, { draw: Gate.front, move: "wind", top: 0.82, by: 1.3 }],
  time: [
    sky(Cherry.sky),
    { draw: Cherry.branch, move: "hang", top: 0.1, low: 0.24 },
    { draw: Cherry.back, move: "still", top: 0.68 },
    { draw: Cherry.front, move: "wind", top: 0.8 },
    { draw: Cherry.near, move: "wind", top: 0.82, by: 1.4 },
  ],
  ayahs: [sky(Sunflowers.sky), { draw: Sunflowers.back, move: "still", top: 0.7 }, { draw: Sunflowers.front, move: "wind", top: 0.8 }, { draw: Sunflowers.near, move: "wind", top: 0.84, by: 1.5 }],
  surah: [{ draw: Wheat.back, move: "still", top: 0 }, { draw: Wheat.front, move: "wind", top: 0.82, by: 1.5 }, { draw: Wheat.near, move: "wind", top: 0.84, by: 2.1 }],
  words: [
    { ...sky(Pond.sky), by: 1.8 },
    { draw: Pond.back, move: "still", top: 0.7 },
    { draw: Pond.light, move: "shine", top: 0.78 },
    { draw: Pond.front, move: "float", top: 0.8 },
    { draw: Pond.near, move: "wind", top: 0.7 },
  ],
  heart: [{ draw: Roses.back, move: "still", top: 0.5 }, { draw: Roses.front, move: "wind", top: 0.24, by: 0.22 }],
  flower: [
    { draw: Lights.string, move: "hang", top: 0.07, low: 0.24, by: 1.6 },
    { draw: Lights.back, move: "still", top: 0.76 },
    { draw: Lights.front, move: "still", top: 0.78 },
    { draw: Lights.near, move: "wind", top: 0.86, by: 1.5 },
  ],
  wish: [{ draw: Wood.back, move: "still", top: 0.48 }, { draw: Wood.front, move: "wind", top: 0.8 }, { draw: Wood.near, move: "wind", top: 0.88, by: 1.6 }],
  end: [{ draw: Hills.back, move: "still", top: 0.74 }, { draw: Hills.front, move: "wind", top: 0.93, by: 1.6 }],
};
export const hasPlace = (k: PageKey) => k in PLACES;

/* ---------- What moves in the air ---------- */
type Kind = "petal" | "butterfly" | "firefly";
const AIR: Partial<Record<PageKey, { kind: Kind; n: number; colors: string[] }>> = {
  early: { kind: "butterfly", n: 2, colors: ["#F7B8C6", "#FFF3DC"] },
  time: { kind: "petal", n: 14, colors: ["#FFDDE5", "#F6BFCD"] },
  ayahs: { kind: "butterfly", n: 4, colors: ["#FFFFFF", "#F7C35F"] },
  surah: { kind: "butterfly", n: 3, colors: ["#F39A5B", "#FFF1CE"] },
  heart: { kind: "petal", n: 12, colors: ["#EBA0B0", "#FBE0C6"] },
  flower: { kind: "firefly", n: 5, colors: ["#FFE6A0"] },
  wish: { kind: "firefly", n: 15, colors: ["#FFF0A6", "#D6FFC0"] },
};

/* What a worklet may branch on is a number. */
const KIND = { petal: 0, butterfly: 1, firefly: 2 } as const;
const MOVE = { still: 0, drift: 1, hang: 2, wind: 3, float: 4, shine: 5 } as const;

function Mote({ k, kind, color, t, w, h, still }: { k: number; kind: Kind; color: string; t: SharedValue<number>; w: number; h: number; still: boolean }) {
  const sort = KIND[kind];
  const a = rnd(k, 41);
  const b = rnd(k, 42);
  const s = kind === "petal" ? 9 + 5 * b : kind === "butterfly" ? 20 + 6 * b : 22 + 14 * b;
  const st = useAnimatedStyle(() => {
    /* Without motion each rests where it is a little way in. */
    const now = still ? 4 + k : t.value;
    if (sort === 0) {
      const q = (now * (0.055 + 0.03 * b) + a) % 1;
      const fade = Math.min(1, Math.min(q * 8, (1 - q) * 5));
      return { opacity: fade * 0.9, transform: [{ translateX: w * (1.02 - 1.05 * b - 0.3 * q) + Math.sin(now * 0.9 + k * 2) * 16 }, { translateY: h * (0.16 + 0.76 * q) }, { rotate: `${now * 46 + k * 60}deg` }, { scaleX: 0.55 + 0.45 * Math.cos(now * 1.3 + k) }] };
    }
    if (sort === 1) {
      /* A wide, wandering round over the plants. */
      const p = now * (0.17 + 0.05 * b) + a * 6.28;
      return { opacity: 1, transform: [{ translateX: w * (0.5 + 0.42 * Math.sin(p)) - s / 2 }, { translateY: h * (0.79 + 0.045 * Math.sin(p * 2.3 + k) + 0.008 * Math.sin(now * 3 + k)) }, { rotate: `${14 * Math.cos(p)}deg` }, { scaleX: 0.32 + 0.68 * Math.abs(Math.cos(now * 5.2 + k)) }] };
    }
    const glow = 0.5 + 0.5 * Math.sin(now * (0.8 + 0.7 * b) + k * 1.9);
    return { opacity: 0.1 + 0.9 * glow * glow, transform: [{ translateX: w * ((k * 0.618034) % 1) + Math.sin(now * 0.33 + k) * 26 - s / 2 }, { translateY: h * (0.72 + 0.22 * a) + Math.cos(now * 0.41 + k * 2) * 22 }, { rotate: "0deg" }, { scaleX: 1 }] };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: s, height: s }, st]}>
      <Svg width={s} height={s} viewBox="-10 -10 20 20">
        {kind === "petal" ? <Path d="M0 -9C6 -5 6 4 0 9C-6 4 -6 -5 0 -9Z" fill={color} /> : null}
        {kind === "butterfly" ? (
          <>
            <Path d="M0 0C2 -9 10 -10 9.5 -4C9 0 4 1 0 0C4 1 7 4 5.5 7C3.5 9.5 0.5 5 0 0C-0.5 5 -3.5 9.5 -5.5 7C-7 4 -4 1 0 0C-4 1 -9 0 -9.5 -4C-10 -10 -2 -9 0 0Z" fill={color} />
            <Path d="M0 -3.5V5" stroke="#5A4038" strokeWidth={1.2} strokeLinecap="round" />
          </>
        ) : null}
        {kind === "firefly" ? (
          <>
            <Glow x={0} y={0} r={10} color={color} o={0.8} id={`ff${k}`} />
            <Circle r={1.7} fill="#FFFDEB" />
          </>
        ) : null}
      </Svg>
    </Animated.View>
  );
}
function Air({ page, t, w, h, still }: { page: PageKey; t: SharedValue<number>; w: number; h: number; still: boolean }) {
  const x = AIR[page];
  if (!x) return null;
  return (
    <Animated.View pointerEvents="none" entering={still ? undefined : FadeIn.delay(500).duration(900)} exiting={still ? undefined : FadeOut.duration(300)} style={StyleSheet.absoluteFill}>
      {Array.from({ length: x.n }, (_, k) => (
        <Mote key={k} k={k} kind={x.kind} color={x.colors[k % x.colors.length]} t={t} w={w} h={h} still={still} />
      ))}
    </Animated.View>
  );
}

/* Drawn a little past both edges, so a field that leans never shows where its picture ends. */
const OVER = 44;
const Painted = memo(function Painted({ k, n, w, h, dark }: { k: PageKey; n: number; w: number; h: number; dark: boolean }) {
  const { draw, top, low = 1 } = PLACES[k]![n];
  const art = useMemo(() => draw({ w, h, u: Math.min(1.35, w / 390, h / 800), c: dark ? (x) => mixed(x, "#141636", 0.46) : (x) => x, id: `wp${k}${n}`, dark }), [draw, k, n, w, h, dark]);
  const y = Math.floor(h * top);
  const tall = Math.ceil(h * low) - y;
  return (
    <Svg width={w + OVER * 2} height={tall} viewBox={`${-OVER} ${y} ${w + OVER * 2} ${tall}`}>
      {art}
    </Svg>
  );
});

function LayerView({ k, n, i, at, t, gust, w, h, dark, still }: { k: PageKey; n: number; i: number; at: SharedValue<number>; t: SharedValue<number>; gust: SharedValue<number>; w: number; h: number; dark: boolean; still: boolean }) {
  const { move, top, by = 1 } = PLACES[k]![n];
  const how = MOVE[move];
  const st = useAnimatedStyle(() => {
    const off = Math.min(1, Math.abs(at.value - i));
    const now = still ? 0 : t.value + n * 1.7 + i;
    /* The near ones come up further as their page does, and stand up into it. */
    const rise = off * (12 + n * 14);
    let x = 0;
    let y = rise;
    let lean = 0;
    let sx = 1;
    let sy = 1;
    let o = Math.max(0, 1 - off);
    if (how === 1) x = Math.sin(now * 0.16) * 30 * by + gust.value * 14;
    if (how === 2) {
      lean = (Math.sin(now * 0.9) * 1.6 + gust.value * 9) * by;
      y = -off * 30 + Math.sin(now * 0.7) * 1.5;
    }
    if (how === 3) {
      /* Long breaths with short ones in them, and a finger's push on top. */
      lean = (Math.sin(now * 0.8) * 1.5 + Math.sin(now * 2.1) * 0.55 - gust.value * 9) * by;
      sy = 1 - off * 0.35;
    }
    if (how === 4) {
      y = rise + Math.sin(now * 0.9) * 3;
      x = Math.sin(now * 0.5) * 4 + gust.value * 9;
    }
    if (how === 5) {
      sx = 1 + 0.07 * Math.sin(now * 1.3) + 0.03 * Math.sin(now * 3.1);
      o *= 0.72 + 0.28 * Math.sin(now * 1.9);
    }
    return { opacity: o, transform: [{ translateX: x }, { translateY: y }, { skewX: `${lean}deg` }, { scaleX: sx }, { scaleY: sy }] };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: -OVER, top: Math.floor(h * top), transformOrigin: move === "hang" ? "50% 0%" : "50% 100%" }, st]}>
      <Painted k={k} n={n} w={w} h={h} dark={dark} />
    </Animated.View>
  );
}

export function Place({ k, i, at, t, gust, w, h, dark, live, still }: { k: PageKey; i: number; at: SharedValue<number>; /* Seconds, for the wind. */ t: SharedValue<number>; /* -1 to 1: pushed by a finger. */ gust: SharedValue<number>; w: number; h: number; dark: boolean; /* The page being looked at: only there is anything in the air. */ live: boolean; still: boolean }) {
  const layers = PLACES[k];
  if (!layers) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID={`place-${k}`}>
      {layers.map((_, n) => (
        <LayerView key={n} k={k} n={n} i={i} at={at} t={t} gust={gust} w={w} h={h} dark={dark} still={still} />
      ))}
      {live ? <Air page={k} t={t} w={w} h={h} still={still} /> : null}
    </View>
  );
}
