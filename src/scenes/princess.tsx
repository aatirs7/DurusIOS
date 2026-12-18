import { useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { crown, scenery, windows } from "./art/princess";
import type { Scene } from "./types";

/*
  Princess (owner, 18 Dec: "a castle in the background, some scenery like
  that"): a castle on a hill at sunset (./art/princess), gold sparkles
  rising slowly and a few rose petals falling. When a passage is memorized
  the sparkles rise, the petals come down and a small crown fades in above
  the name, then everything rests.
*/
const A = SCENE_ART.princess;

/* A four pointed glint in a box of 2r, and a rose petal in a box of 2r. */
function glintPath(r: number): string {
  const k = r * 0.16;
  return `M${r} 0 Q${r + k} ${r - k} ${2 * r} ${r} Q${r + k} ${r + k} ${r} ${2 * r} Q${r - k} ${r + k} 0 ${r} Q${r - k} ${r - k} ${r} 0 Z`;
}
function petalPath(r: number): string {
  return `M${r} ${0.1 * r} C${1.75 * r} ${0.45 * r} ${1.6 * r} ${1.55 * r} ${r} ${1.9 * r} C${0.4 * r} ${1.55 * r} ${0.25 * r} ${0.45 * r} ${r} ${0.1 * r} Z`;
}

function Glint({ r, deep }: { r: number; deep: boolean }) {
  return (
    <Svg width={r * 2} height={r * 2}>
      <Circle cx={r} cy={r} r={r * 0.62} fill={A.sparkle} opacity={0.45} />
      <Path d={glintPath(r)} fill={deep ? A.goldDeep : A.gold} />
    </Svg>
  );
}

function RosePetal({ r, deep }: { r: number; deep: boolean }) {
  return (
    <Svg width={r * 2} height={r * 2}>
      <Path d={petalPath(r)} fill={deep ? A.petalDeep : A.petal} />
    </Svg>
  );
}

/* ---------- Scenery ---------- */

/* Which windows breathe, and how slowly. */
const LIT = [4, 6, 9];

function WindowGlow({ x, y, r, k }: { x: number; y: number; r: number; k: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(k * 1300, withRepeat(withTiming(1, { duration: 3600 + k * 700, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [v, k]);
  const st = useAnimatedStyle(() => ({ opacity: 0.15 + 0.6 * v.value }));
  const box = r * 3;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: x - box / 2, top: y - box / 2, width: box, height: box }, st]}>
      <Svg width={box} height={box}>
        <Circle cx={box / 2} cy={box / 2} r={box / 2} fill={A.window} opacity={0.22} />
        <Circle cx={box / 2} cy={box / 2} r={box / 4} fill={A.window} opacity={0.4} />
      </Svg>
    </Animated.View>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${scenery(w, h)}</svg>`, [w, h]);
  const lit = useMemo(() => {
    const all = windows(w, h);
    return LIT.map((i) => all[i % all.length]);
  }, [w, h]);
  return (
    <>
      <SvgXml testID="princess-scenery" xml={xml} width={w} height={h} style={StyleSheet.absoluteFill} />
      {still ? null : lit.map((p, k) => <WindowGlow key={k} x={p.x} y={p.y} r={p.r} k={k} />)}
    </>
  );
}

/* ---------- Drift: eight slow sparkles rising, four petals falling ---------- */

const SPARKS = Array.from({ length: 8 }, (_, k) => ({
  x: 0.05 + ((k * 0.618034 + 0.21) % 1) * 0.9,
  y: 0.3 + ((k * 0.381966 + 0.4) % 1) * 0.66,
  ms: 15000 + ((k * 3779) % 9000),
  delay: (k * 1931) % 9000,
  r: 3.5 + ((k * 31) % 5) * 0.7,
  swing: 6 + (k % 3) * 4,
}));

function Spark({ k, w, h }: { k: number; w: number; h: number }) {
  const d = SPARKS[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w - d.r;
  const y0 = d.y * h;
  const rise = h * 0.24;
  const swing = d.swing;
  const st = useAnimatedStyle(() => {
    /* Lit in the middle of its rise, a slow glimmer on top. */
    const lit = Math.sin(v.value * 3.1416);
    const shine = 0.7 + 0.3 * Math.sin(v.value * 31.416 + x0);
    return {
      opacity: lit * shine * 0.85,
      transform: [{ translateX: x0 + Math.sin(v.value * 6.283 + x0) * swing }, { translateY: y0 - v.value * rise }],
    };
  });
  return (
    <Animated.View testID="princess-spark" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <Glint r={d.r} deep={k % 3 === 0} />
    </Animated.View>
  );
}

const PETALS = Array.from({ length: 4 }, (_, k) => ({
  x: ((k * 0.618034 + 0.08) % 1) * 1.04 - 0.02,
  ms: 13000 + ((k * 3779) % 6000),
  delay: (k * 3100) % 11000,
  spin: k % 2 ? 1 : -1,
  r: 5.5 + ((k * 31) % 4),
}));

function FallingPetal({ k, w, h }: { k: number; w: number; h: number }) {
  const d = PETALS[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const fall = h + 60;
  const spin = d.spin;
  const st = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.85 : 0,
    transform: [{ translateX: x0 + Math.sin(v.value * 9.42 + x0) * 20 }, { translateY: -30 + v.value * fall }, { rotate: `${v.value * 300 * spin}deg` }],
  }));
  return (
    <Animated.View testID="princess-petal" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <RosePetal r={d.r} deep={k % 2 === 1} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {SPARKS.map((_, k) => (
        <Spark key={`s${k}`} k={k} w={w} h={h} />
      ))}
      {PETALS.map((_, k) => (
        <FallingPetal key={`p${k}`} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate ---------- */

/*
  One clock, 0 to 1 over about four seconds. Each piece takes its own part
  of it and eases to its place, so the end of the clock is the finished
  picture, and `still` simply starts there. Nothing comes to rest in the
  middle of the screen, where the surah's name is (40% to 60% of the height).
*/
const CELEBRATE_MS = 4200;

/* Where each sparkle rests: above the name and below it, more toward the sides. */
const RISERS = Array.from({ length: 12 }, (_, k) => {
  const upper = k % 2 === 0;
  const u = (k * 0.618034 + 0.17) % 1;
  const v = (k * 0.381966 + 0.29) % 1;
  return {
    /* The high ones keep to the sides, clear of the crown and the words under it. */
    x: !upper ? 0.07 + u * 0.86 : u < 0.5 ? 0.06 + u * 0.5 : 0.69 + (u - 0.5) * 0.5,
    y: upper ? 0.07 + v * 0.23 : 0.66 + v * 0.24,
    from: ((k * 5) % 12) / 12 * 0.42,
    r: 4 + ((k * 31) % 5) * 0.9,
    deep: k % 3 === 0,
  };
});

/* Where each petal comes to lie: the lower ones down the sides, a few high up. */
const FALLERS = Array.from({ length: 7 }, (_, k) => {
  const low = k % 3 !== 2;
  const side = k % 2 === 0 ? 0.04 + ((k * 0.37) % 1) * 0.16 : 0.8 + ((k * 0.37) % 1) * 0.16;
  return {
    x: low ? side : k % 2 === 0 ? 0.12 + ((k * 0.618034) % 1) * 0.16 : 0.72 + ((k * 0.618034) % 1) * 0.16,
    y: low ? 0.68 + ((k * 0.381966) % 1) * 0.24 : 0.08 + ((k * 0.381966) % 1) * 0.16,
    from: ((k * 3) % 7) / 7 * 0.3,
    r: 6 + ((k * 31) % 4),
    turn: (k % 2 ? 1 : -1) * (70 + k * 22),
    deep: k % 2 === 1,
  };
});

function Riser({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const d = RISERS[k];
  const x0 = d.x * w - d.r;
  const y0 = d.y * h - d.r;
  const from = d.from;
  const rise = h * 0.1;
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - from) / 0.55));
    const e = 1 - Math.pow(1 - p, 3);
    return { opacity: e * 0.9, transform: [{ translateX: x0 }, { translateY: y0 + (1 - e) * rise }, { scale: 0.6 + 0.4 * e }] };
  });
  return (
    <Animated.View testID="princess-riser" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <Glint r={d.r} deep={d.deep} />
    </Animated.View>
  );
}

function Faller({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const d = FALLERS[k];
  const x0 = d.x * w - d.r;
  const y1 = d.y * h - d.r;
  const drop = y1 + 40;
  const from = d.from;
  const turn = d.turn;
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - from) / 0.68));
    const e = 1 - Math.pow(1 - p, 2);
    return {
      opacity: Math.min(1, p * 6) * 0.9,
      transform: [{ translateX: x0 + Math.sin(e * 6.283) * 14 * (1 - e) }, { translateY: y1 - (1 - e) * drop }, { rotate: `${turn * e}deg` }],
    };
  });
  return (
    <Animated.View testID="princess-faller" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <RosePetal r={d.r} deep={d.deep} />
    </Animated.View>
  );
}

function Crown({ t, w, h }: { t: SharedValue<number>; w: number; h: number }) {
  const size = Math.round(Math.min(72, w * 0.19));
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${crown(size)}</svg>`, [size]);
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - 0.38) / 0.5));
    const e = 1 - Math.pow(1 - p, 3);
    return { opacity: e, transform: [{ translateY: (1 - e) * -10 }, { scale: 0.92 + 0.08 * e }] };
  });
  /*
    Its foot rests near 30% of the height, and higher on a short phone: the
    words under it (components/PassMoment) are a fixed height, centred above
    the buttons, so their top is about 200pt above the middle of the screen.
  */
  const foot = Math.max(size * 0.8 + 28, Math.min(h * 0.3, h / 2 - 200));
  return (
    <Animated.View testID="princess-crown" pointerEvents="none" style={[{ position: "absolute", left: (w - size) / 2, top: foot - size * 0.8, width: size, height: size }, st]}>
      <SvgXml xml={xml} width={size} height={size} />
    </Animated.View>
  );
}

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  const t = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    t.value = withDelay(350, withTiming(1, { duration: CELEBRATE_MS, easing: Easing.linear }));
  }, [still, t]);
  return (
    <>
      {RISERS.map((_, k) => (
        <Riser key={`r${k}`} k={k} t={t} w={w} h={h} />
      ))}
      {FALLERS.map((_, k) => (
        <Faller key={`f${k}`} k={k} t={t} w={w} h={h} />
      ))}
      <Crown t={t} w={w} h={h} />
    </>
  );
}

/* ---------- Icon: a simple crown ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4.6 16.8 3.4 7.6 8.2 11.6 12 5 15.8 11.6 20.6 7.6 19.4 16.8Z" stroke={color} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
      <Path d="M5.2 20h13.6" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export const princess: Scene = { Scenery, Drift, Celebrate, Icon };
