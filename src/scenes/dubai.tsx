import { useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { abra, back, front, glints, layout, lights } from "./art/dubai";
import type { Scene } from "./types";

/*
  Dubai creek (owner, 25 Dec). Golden hour over the creek: the old Al Fahidi
  quarter on the near bank, coral stone with square wind towers and a small
  mosque; the creek holding the sky; the modern skyline soft and hazy across
  the water, one very tall needle among it. The drawing is art/dubai; this
  file lays it on the screen and gives it what moves:

  Scenery    the drawing in two layers, and between them an abra gliding
             very slowly across the creek, behind the wind towers and the
             minaret. Glints shimmer on the water and the skyline's windows
             come on and go, group by group, as dusk falls.
  Drift      a dozen warm motes rising slowly through the golden air.
  Celebrate  the skyline lights up fully, gentle sparkles bloom high over
             the far towers and fade, and a few lights stay; then it rests.
*/
const C = SCENE_ART.dubai;

const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

const GROUPS = [0, 1, 2, 3, 4];

/* A band of the drawing, from `top` down `tall`, laid at its place on the screen (the whole drawing's coordinates, cropped). */
const band = (w: number, top: number, tall: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${tall}" viewBox="0 ${top} ${w} ${tall}">${body}</svg>`;

/* The drawing behind the abra, the whole window. */
function Back({ w, h }: { w: number; h: number }) {
  const xml = useMemo(() => wrap(w, h, back(w, h)), [w, h]);
  return <SvgXml testID="dubai-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* The old quarter in front of the abra: only the lower part of the window, where it stands. */
function Front({ w, h }: { w: number; h: number }) {
  const top = Math.floor(h * 0.6);
  const xml = useMemo(() => band(w, top, h - top, front(w, h)), [w, h, top]);
  return <SvgXml testID="dubai-front" xml={xml} width={w} height={h - top} pointerEvents="none" style={{ position: "absolute", left: 0, top, width: w, height: h - top }} />;
}

/* One group of the skyline's windows, its light `v` from 0 to 1. Only the skyline's band of the window is drawn. */
function Lights({ w, h, g, v }: { w: number; h: number; g: number; v: SharedValue<number> }) {
  const { s, horizon, needleTop } = layout(w, h);
  const top = Math.floor(needleTop - 2 * s);
  const tall = Math.ceil(horizon + 2 * s) - top;
  const xml = useMemo(() => band(w, top, tall, lights(w, h, g)), [w, h, g, top, tall]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View testID="dubai-lights" pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: w, height: tall }, st]}>
      <SvgXml xml={xml} width={w} height={tall} />
    </Animated.View>
  );
}

/* A group of windows coming on and going, slowly, each group on its own beat, so they seem to light one by one. Held half lit under Reduce Motion. */
function Twinkle({ w, h, g, still }: { w: number; h: number; g: number; still: boolean }) {
  const v = useSharedValue(still ? 0.6 : 0.15);
  useEffect(() => {
    if (still) {
      v.value = 0.6;
      return;
    }
    v.value = withDelay(g * 1900, withRepeat(withTiming(1, { duration: 6400 + g * 1100, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [still, g, v]);
  return <Lights w={w} h={h} g={g} v={v} />;
}

/* A four pointed glint. */
function Star({ size, color }: { size: number; color: string }) {
  const c = size / 2;
  const a = size * 0.09;
  return (
    <Svg width={size} height={size}>
      <Path d={`M${c} 0Q${c + a} ${c - a} ${size} ${c}Q${c + a} ${c + a} ${c} ${size}Q${c - a} ${c + a} 0 ${c}Q${c - a} ${c - a} ${c} 0Z`} fill={color} />
    </Svg>
  );
}

/* A glint on the water: it brightens and fades on its own slow beat. */
function WaterGlint({ k, w, h, still }: { k: number; w: number; h: number; still: boolean }) {
  const g = glints(w, h)[k];
  const v = useSharedValue(still ? 0.5 : 0);
  useEffect(() => {
    if (still) {
      v.value = 0.5;
      return;
    }
    v.value = withDelay((k * 1370) % 4000, withRepeat(withTiming(1, { duration: 2300 + ((k * 610) % 1700), easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [still, k, v]);
  const st = useAnimatedStyle(() => ({ opacity: v.value * 0.95, transform: [{ scale: 0.6 + 0.4 * v.value }] }));
  return (
    <Animated.View testID="dubai-glint" pointerEvents="none" style={[{ position: "absolute", left: g.x - g.size / 2, top: g.y - g.size / 2, width: g.size, height: g.size }, st]}>
      <Star size={g.size} color={C.glint} />
    </Animated.View>
  );
}

const CROSS = 74000;

/*
  The abra on its long crossing, `p` from 0 (out of sight on the left) to 1
  (out of sight on the right). Its box is 38 by 14 units (8 of them behind the stern for the wake), the waterline at 9.
*/
function Abra({ w, h, p }: { w: number; h: number; p: SharedValue<number> }) {
  const { s: unit, lane } = layout(w, h);
  /* Smaller than the dhow at the quay: it is farther out on the water. */
  const s = unit * 0.72;
  const bw = 38 * s;
  const bh = 14 * s;
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${bw}" height="${bh}" viewBox="${-8 * s} 0 ${bw} ${bh}">${abra(s)}</svg>`, [bw, bh, s]);
  const from = -bw;
  const span = w + bw * 1.3;
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: from + p.value * span }] }));
  return (
    <Animated.View testID="dubai-abra" pointerEvents="none" style={[{ position: "absolute", left: 0, top: lane - 9 * s, width: bw, height: bh }, st]}>
      <SvgXml xml={xml} width={bw} height={bh} />
    </Animated.View>
  );
}

/* Where the abra rests in a still picture: out on the open water left of the dhow. */
const ABRA_REST = 0.5;

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const p = useSharedValue(still ? ABRA_REST : 0);
  useEffect(() => {
    if (still) {
      p.value = ABRA_REST;
      return;
    }
    /* Slow at both ends, out of sight, which leaves a quiet spell between crossings. */
    p.value = withDelay(1500, withRepeat(withTiming(1, { duration: CROSS, easing: Easing.inOut(Easing.quad) }), -1, false));
  }, [still, p]);
  return (
    <>
      <Back w={w} h={h} />
      {GROUPS.map((g) => (
        <Twinkle key={g} w={w} h={h} g={g} still={still} />
      ))}
      {glints(w, h).map((_, k) => (
        <WaterGlint key={k} k={k} w={w} h={h} still={still} />
      ))}
      <Abra w={w} h={h} p={p} />
      <Front w={w} h={h} />
    </>
  );
}

/* ---------- Drift: warm motes in the golden air ---------- */

const MOTES = Array.from({ length: 11 }, (_, k) => ({
  x: ((k * 0.618034 + 0.17) % 1) * 1.04 - 0.02,
  y: 0.62 + ((k * 0.381966) % 1) * 0.26,
  rise: 0.22 + ((k * 7) % 5) * 0.05,
  ms: 16000 + ((k * 3779) % 9000),
  delay: (k * 1931) % 12000,
  size: 1.4 + ((k * 31) % 5) * 0.35,
  swing: 10 + ((k * 17) % 4) * 4,
}));

/* A small warm dot with a soft halo. */
function Mote({ size }: { size: number }) {
  const box = size * 5;
  return (
    <Svg width={box} height={box}>
      <Circle cx={box / 2} cy={box / 2} r={size * 2.2} fill={C.sunGlow} opacity={0.22} />
      <Circle cx={box / 2} cy={box / 2} r={size} fill={C.mote} />
    </Svg>
  );
}

/* One mote: it rises slowly and leans with the air, fading in and out along the way. */
function Floating({ k, w, h }: { k: number; w: number; h: number }) {
  const d = MOTES[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w - d.size * 2.5;
  const y0 = d.y * h;
  const rise = d.rise * h;
  const swing = d.swing;
  const st = useAnimatedStyle(() => ({
    opacity: Math.sin(v.value * 3.1416) * 0.85,
    transform: [{ translateX: x0 + Math.sin(v.value * 4.2 + x0) * swing + v.value * 18 }, { translateY: y0 - v.value * rise }],
  }));
  return (
    <Animated.View testID="dubai-mote" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <Mote size={d.size} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {MOTES.map((_, k) => (
        <Floating key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate: the skyline lights up and sparkles bloom over it ---------- */

const MOMENT = 4200;

/* The blooms: high over the far towers, clear of the middle of the screen. Each starts at `from` and lasts `len` of the moment. */
const BURSTS = [
  { x: 0.3, y: 0.31, r: 34, from: 0.08, len: 0.42 },
  { x: 0.64, y: 0.21, r: 44, from: 0.18, len: 0.46 },
  { x: 0.84, y: 0.33, r: 30, from: 0.3, len: 0.4 },
  { x: 0.15, y: 0.17, r: 32, from: 0.38, len: 0.42 },
  { x: 0.48, y: 0.35, r: 26, from: 0.46, len: 0.38 },
  { x: 0.76, y: 0.11, r: 36, from: 0.52, len: 0.42 },
];

/* A bloom's sparks: an outer ring, an inner ring turned half a step, and a bright heart. */
function bloomDots(r: number) {
  const out: { x: number; y: number; size: number; color: string }[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832;
    out.push({ x: r + Math.cos(a) * r * 0.86, y: r + Math.sin(a) * r * 0.86, size: r * 0.07, color: i % 2 ? C.gold : C.spark });
  }
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / 7) * 6.2832;
    out.push({ x: r + Math.cos(a) * r * 0.46, y: r + Math.sin(a) * r * 0.46, size: r * 0.055, color: C.window });
  }
  out.push({ x: r, y: r, size: r * 0.09, color: C.spark });
  return out;
}

function Bloom({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const b = BURSTS[k];
  const r = (b.r * Math.min(w, 430)) / 393;
  const dots = useMemo(() => bloomDots(r), [r]);
  const { from, len } = b;
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - from) / len));
    /* Opening out and slowing, bright at first, gone by its end. */
    const open = 1 - (1 - p) * (1 - p) * (1 - p);
    const o = p <= 0 ? 0 : Math.min(1, p * 6) * (1 - p) * (1 - p);
    return { opacity: o, transform: [{ scale: 0.2 + 0.8 * open }] };
  });
  return (
    <Animated.View testID="dubai-burst" pointerEvents="none" style={[{ position: "absolute", left: b.x * w - r, top: b.y * h - r, width: r * 2, height: r * 2 }, st]}>
      <Svg width={r * 2} height={r * 2}>
        <Circle cx={r} cy={r} r={r * 0.6} fill={C.sunGlow} opacity={0.14} />
        {dots.map((d, i) => (
          <Circle key={i} cx={d.x} cy={d.y} r={d.size} fill={d.color} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/* The lights that stay: where the blooms opened, and a few on the water. */
const SPARKS = [
  { x: 0.3, y: 0.31, size: 12, rest: 0.75 },
  { x: 0.64, y: 0.21, size: 15, rest: 0.9 },
  { x: 0.84, y: 0.33, size: 10, rest: 0.6 },
  { x: 0.15, y: 0.17, size: 11, rest: 0.7 },
  { x: 0.48, y: 0.35, size: 9, rest: 0.5 },
  { x: 0.76, y: 0.11, size: 12, rest: 0.8 },
  { x: 0.55, y: 0.08, size: 8, rest: 0.45 },
  { x: 0.08, y: 0.3, size: 8, rest: 0.45 },
];

function Spark({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const g = SPARKS[k];
  const { rest, size } = g;
  const from = BURSTS[k] ? BURSTS[k].from + 0.1 : 0.55;
  const st = useAnimatedStyle(() => {
    const c = Math.max(0, Math.min(1, (t.value - from) / 0.25));
    const o = c * c * (3 - 2 * c) * rest;
    return { opacity: o, transform: [{ scale: 0.5 + 0.5 * c }] };
  });
  return (
    <Animated.View testID="dubai-spark" pointerEvents="none" style={[{ position: "absolute", left: g.x * w - size / 2, top: g.y * h - size / 2, width: size, height: size }, st]}>
      <Star size={size} color={C.spark} />
    </Animated.View>
  );
}

/* Each group of windows coming on in turn and staying lit. */
function LitUp({ w, h, g, still }: { w: number; h: number; g: number; still: boolean }) {
  const v = useSharedValue(still ? 1 : 0.2);
  useEffect(() => {
    if (still) {
      v.value = 1;
      return;
    }
    v.value = withDelay(300 + g * 420, withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.cubic) }));
  }, [still, g, v]);
  return <Lights w={w} h={h} g={g} v={v} />;
}

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  const t = useSharedValue(still ? 1 : 0);
  const p = useSharedValue(ABRA_REST);
  useEffect(() => {
    if (still) {
      t.value = 1;
      return;
    }
    t.value = withTiming(1, { duration: MOMENT, easing: Easing.linear });
  }, [still, t]);
  return (
    <>
      <Back w={w} h={h} />
      {GROUPS.map((g) => (
        <LitUp key={g} w={w} h={h} g={g} still={still} />
      ))}
      <Abra w={w} h={h} p={p} />
      <Front w={w} h={h} />
      {BURSTS.map((_, k) => (
        <Bloom key={k} k={k} t={t} w={w} h={h} />
      ))}
      {SPARKS.map((_, k) => (
        <Spark key={k} k={k} t={t} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Icon: a wind tower ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M7 21.2V4.6h10v16.6M6 4.6h12M7.2 2.8v1.8M16.8 2.8v1.8M9.2 12V7.6a0.9 0.9 0 0 1 1.8 0V12M13 12V7.6a0.9 0.9 0 0 1 1.8 0V12M6.4 12.6h11.2M4 21.2h16"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export const dubai: Scene = { Scenery, Drift, Celebrate, Icon };
