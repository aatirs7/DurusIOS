import { useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { glow, scenery } from "./art/winter";
import type { Scene } from "./types";

/*
  Winter palace (owner, 17 Dec). A wide silver palace far off on a snowy
  rise, ice blue domes and slender towers, warm windows, pines heavy with
  snow at the sides, under a pale sky. The drawing is art/winter; this file
  lays it on the screen and gives it what little moves:

  Scenery    the still drawing, and the windows' lamplight breathing slowly.
  Drift      a dozen small flakes, slow and sparse.
  Celebrate  the palace again, snow settling out of the air, glints coming
             and going across the sky, and the windows warming to full; then
             it rests.
*/
const C = SCENE_ART.winter;

const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/* The still drawing. */
function Still({ w, h }: { w: number; h: number }) {
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  return <SvgXml testID="winter-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* The windows' light, laid over the drawing: `v` is how bright, 0 to 1. */
function Lamps({ w, h, v }: { w: number; h: number; v: SharedValue<number> }) {
  const xml = useMemo(() => wrap(w, h, glow(w, h)), [w, h]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View testID="winter-lamps" pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <SvgXml xml={xml} width={w} height={h} />
    </Animated.View>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  /* Lamplight: a slow breath between dim and half lit. Held at a third under Reduce Motion. */
  const v = useSharedValue(still ? 0.34 : 0.16);
  useEffect(() => {
    if (still) {
      v.value = 0.34;
      return;
    }
    v.value = withRepeat(withTiming(0.55, { duration: 5600, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [still, v]);
  return (
    <>
      <Still w={w} h={h} />
      <Lamps w={w} h={h} v={v} />
    </>
  );
}

/* ---------- Drift: slow sparse snow ---------- */

const FLAKES = 12;

/* Fixed, scattered flakes: 17 to 27 s down the screen, small, each with its own sway. */
const FLAKE = Array.from({ length: FLAKES }, (_, k) => ({
  x: ((k * 0.618034 + 0.29) % 1) * 1.04 - 0.02,
  ms: 17000 + ((k * 3779) % 10000),
  delay: (k * 2143) % 15000,
  size: 2 + ((k * 31) % 7) * 0.42,
  swing: 9 + ((k * 17) % 4) * 5,
  pace: 6.283 * (1 + (k % 3)),
}));

/* A soft dot of snow with a cold halo, so it shows against the pale sky. */
function Dot({ size }: { size: number }) {
  const box = size * 4;
  return (
    <Svg width={box} height={box}>
      <Circle cx={box / 2} cy={box / 2} r={size * 1.8} fill={C.ice} opacity={0.3} />
      <Circle cx={box / 2} cy={box / 2} r={size} fill={C.snow} />
    </Svg>
  );
}

function Flake({ k, w, h }: { k: number; w: number; h: number }) {
  const d = FLAKE[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const fall = h + 40;
  const swing = d.swing;
  const pace = d.pace;
  const st = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.92 : 0,
    transform: [{ translateX: x0 + Math.sin(v.value * pace + x0) * swing }, { translateY: -20 + v.value * fall }],
  }));
  return (
    <Animated.View testID="winter-palace-flake" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <Dot size={d.size} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {FLAKE.map((_, k) => (
        <Flake key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate ---------- */

const MOMENT = 4200;

/*
  Where the snow comes to rest in the finished picture: above the name and
  below it, never across it (40% to 60% of the height stays clear). Each
  flake falls only a short way, so none crosses the name on its way down.
*/
const SETTLE = Array.from({ length: 14 }, (_, k) => {
  const high = k % 7 < 4;
  const r = (k * 0.381966 + 0.07) % 1;
  return {
    x: 0.05 + ((k * 0.618034 + 0.11) % 1) * 0.9,
    y: high ? 0.06 + r * 0.3 : 0.71 + r * 0.13,
    fall: high ? 0.1 + ((k * 13) % 5) * 0.022 : 0.05 + ((k * 13) % 5) * 0.008,
    size: 2.2 + ((k * 31) % 6) * 0.45,
    swing: 6 + ((k * 17) % 4) * 3,
    pace: 3.1416 * (1 + (k % 3)),
    from: ((k * 5) % 14) / 14 / 3,
  };
});

/* One flake of the celebration: it fades in, falls slowly and settles where it will stay. */
function Settling({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const d = SETTLE[k];
  const x0 = d.x * w;
  const y0 = d.y * h;
  const fall = d.fall * h;
  const { swing, pace, from } = d;
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - from) / (1 - from)));
    /* Slowing to a stop; the sway dies away with it. */
    const e = 1 - (1 - p) * (1 - p);
    return {
      opacity: Math.min(1, p * 4) * 0.92,
      transform: [{ translateX: x0 + Math.sin(p * pace) * swing * (1 - e) }, { translateY: y0 - (1 - e) * fall }],
    };
  });
  return (
    <Animated.View testID="winter-settling" pointerEvents="none" style={[{ position: "absolute", top: -d.size * 2, left: -d.size * 2 }, st]}>
      <Dot size={d.size} />
    </Animated.View>
  );
}

/* Glints: across the upper sky, and a few about the palace roofs. Each has its own count of flashes and where it rests. */
const GLINTS = [
  { x: 0.12, y: 0.09, size: 15, n: 2, rest: 0.85 },
  { x: 0.33, y: 0.17, size: 10, n: 3, rest: 0.5 },
  { x: 0.57, y: 0.07, size: 12, n: 2, rest: 0.7 },
  { x: 0.8, y: 0.14, size: 16, n: 3, rest: 0.9 },
  { x: 0.91, y: 0.29, size: 9, n: 2, rest: 0.45 },
  { x: 0.07, y: 0.31, size: 11, n: 3, rest: 0.6 },
  { x: 0.7, y: 0.27, size: 8, n: 4, rest: 0.4 },
  { x: 0.24, y: 0.35, size: 8, n: 2, rest: 0.5 },
  { x: 0.46, y: 0.24, size: 9, n: 3, rest: 0.35 },
  { x: 0.5, y: 0.612, size: 12, n: 2, rest: 0.9 },
  { x: 0.3, y: 0.64, size: 8, n: 3, rest: 0.6 },
  { x: 0.7, y: 0.64, size: 8, n: 4, rest: 0.6 },
  { x: 0.16, y: 0.69, size: 7, n: 2, rest: 0.5 },
  { x: 0.84, y: 0.69, size: 7, n: 3, rest: 0.5 },
];

/* One glint: a small four pointed light that comes and goes, then stays lit at its own strength. */
function Glint({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const g = GLINTS[k];
  const { n, rest, size } = g;
  const phase = (k * 0.37) % 1;
  const st = useAnimatedStyle(() => {
    const p = t.value;
    const flash = Math.max(0, Math.sin((p * n + phase) * 6.283));
    /* The flashing hands over to the resting light through the last third. */
    const hand = Math.max(0, Math.min(1, (p - 0.66) * 3));
    const o = flash * (1 - hand) * Math.min(1, p * 5) + rest * hand;
    return { opacity: o, transform: [{ scale: 0.55 + 0.45 * o }] };
  });
  const c = size / 2;
  const a = size * 0.09;
  return (
    <Animated.View testID="winter-glint" pointerEvents="none" style={[{ position: "absolute", left: g.x * w - c, top: g.y * h - c, width: size, height: size }, st]}>
      <Svg width={size} height={size}>
        <Path d={`M${c} 0Q${c + a} ${c - a} ${size} ${c}Q${c + a} ${c + a} ${c} ${size}Q${c - a} ${c + a} 0 ${c}Q${c - a} ${c - a} ${c} 0Z`} fill={C.sparkle} />
      </Svg>
    </Animated.View>
  );
}

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  /* One clock for the snow and the glints, and the windows warming on their own ease. */
  const t = useSharedValue(still ? 1 : 0);
  const lamps = useSharedValue(still ? 1 : 0.1);
  useEffect(() => {
    if (still) {
      t.value = 1;
      lamps.value = 1;
      return;
    }
    t.value = withTiming(1, { duration: MOMENT, easing: Easing.linear });
    lamps.value = withDelay(700, withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.cubic) }));
  }, [still, t, lamps]);
  return (
    <>
      <Still w={w} h={h} />
      <Lamps w={w} h={h} v={lamps} />
      {SETTLE.map((_, k) => (
        <Settling key={k} k={k} t={t} w={w} h={h} />
      ))}
      {GLINTS.map((_, k) => (
        <Glint key={k} k={k} t={t} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Icon: a six armed snowflake ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {[0, 60, 120].map((a) => (
        <Path key={a} d="M12 2.8v18.4M9.7 4.6L12 6.9l2.3-2.3M9.7 19.4L12 17.1l2.3 2.3" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" transform={`rotate(${a} 12 12)`} />
      ))}
    </Svg>
  );
}

export const winter: Scene = { Scenery, Drift, Celebrate, Icon };
