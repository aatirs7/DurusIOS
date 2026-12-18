import { useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { opened, petalPath, scenery } from "./art/cherry";
import type { Scene } from "./types";

/*
  Cherry blossom (owner, 18 Dec). Boughs of blossom reach in from the two top
  corners over a pale spring sky, and at the foot stand soft hills with a
  couple of blossoming trees (./art/cherry draws all of it, still).

  Drift      petals falling slowly, carried a little to one side as they go.
  Celebrate  a blossom shower: many petals fall across the screen for about
             four seconds, thinning out, while more blossom opens on the
             boughs. Then it rests: the boughs in full bloom over the hills.
*/

const C = SCENE_ART.cherry;
const TINTS = [C.petal, C.blossom, C.glint, C.petal, C.blossomDeep] as const;

const wrap = (w: number, h: number, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;

function Scenery({ w, h }: { w: number; h: number; still: boolean }) {
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  return <SvgXml testID="cherry-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* One fallen petal, drawn once; the view around it is what moves. */
function PetalShape({ size, color }: { size: number; color: string }) {
  const d = useMemo(() => petalPath(size), [size]);
  return (
    <Svg width={size} height={size}>
      <Path d={d} fill={color} />
    </Svg>
  );
}

/* ---------- Drift ---------- */

const DRIFT = Array.from({ length: 11 }, (_, k) => ({
  x: ((k * 0.618034 + 0.07) % 1) * 1.1 - 0.15,
  ms: 13000 + ((k * 3779) % 8000),
  delay: (k * 1733) % 11000,
  spin: k % 2 ? 1 : -1,
  size: 9 + ((k * 31) % 7),
  /* How far the air carries it sideways on the way down, and how wide it sways. */
  slide: 40 + ((k * 47) % 60),
  swing: 10 + ((k * 17) % 4) * 4,
  turns: 0.6 + ((k * 13) % 5) * 0.2,
  color: TINTS[k % TINTS.length],
}));

function DriftPetal({ k, w, h }: { k: number; w: number; h: number }) {
  const d = DRIFT[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const fall = h + 60;
  const { slide, swing, spin, turns } = d;
  const style = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.9 : 0,
    transform: [
      { translateX: x0 + v.value * slide + Math.sin(v.value * 9.42 + x0) * swing },
      { translateY: -30 + v.value * fall },
      { rotate: `${v.value * 360 * turns * spin}deg` },
    ],
  }));
  return (
    <Animated.View testID="cherry-drift" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, style]}>
      <PetalShape size={d.size} color={d.color} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {DRIFT.map((_, k) => (
        <DriftPetal key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate ---------- */

/* The shower's whole length, and when the blossom on the boughs opens within it. */
const SHOWER_MS = 4600;
const OPEN_AT = 400;
const OPEN_MS = 2600;
const FALLING = 30;

/* Petals leave thick and fast at first, then fewer: each later one waits longer than the gap before it. */
const SHOWER = Array.from({ length: FALLING }, (_, k) => ({
  x: ((k * 0.618034 + 0.31) % 1) * 1.16 - 0.14,
  y: -0.04 + ((k * 0.381966) % 1) * 0.16,
  delay: 1900 * Math.pow(k / (FALLING - 1), 1.5),
  ms: 2200 + ((k * 2377) % 500),
  spin: k % 2 ? 1 : -1,
  size: 10 + ((k * 31) % 8),
  slide: 30 + ((k * 47) % 70),
  swing: 8 + ((k * 17) % 4) * 4,
  turns: 0.5 + ((k * 13) % 5) * 0.15,
  reach: 0.78 + ((k * 29) % 7) * 0.05,
  color: TINTS[k % TINTS.length],
}));

function ShowerPetal({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const d = SHOWER[k];
  const x0 = d.x * w;
  const y0 = d.y * h;
  const fall = h * d.reach;
  const { delay, ms, slide, swing, spin, turns } = d;
  const style = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value * SHOWER_MS - delay) / ms));
    /* Shows as it leaves the bough, and is gone before it lands. */
    const show = p <= 0 ? 0 : p < 0.12 ? p / 0.12 : p > 0.72 ? (1 - p) / 0.28 : 1;
    return {
      opacity: show * 0.92,
      transform: [
        { translateX: x0 + p * slide + Math.sin(p * 7.4 + x0) * swing },
        { translateY: y0 + p * fall },
        { rotate: `${p * 360 * turns * spin}deg` },
      ],
    };
  });
  return (
    <Animated.View testID="cherry-shower" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, style]}>
      <PetalShape size={d.size} color={d.color} />
    </Animated.View>
  );
}

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  const base = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  const more = useMemo(() => wrap(w, h, opened(w, h)), [w, h]);
  const t = useSharedValue(0);
  const open = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    t.value = withTiming(1, { duration: SHOWER_MS, easing: Easing.linear });
    open.value = withDelay(OPEN_AT, withTiming(1, { duration: OPEN_MS, easing: Easing.inOut(Easing.quad) }));
  }, [still, t, open]);
  const opening = useAnimatedStyle(() => ({ opacity: open.value }));
  return (
    <>
      <SvgXml xml={base} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />
      <Animated.View testID="cherry-opened" pointerEvents="none" style={[StyleSheet.absoluteFill, opening]}>
        <SvgXml xml={more} width={w} height={h} />
      </Animated.View>
      {still ? null : SHOWER.map((_, k) => <ShowerPetal key={k} k={k} t={t} w={w} h={h} />)}
    </>
  );
}

/* ---------- Icon ---------- */

/* A cherry blossom: five petals, each notched at its tip, round a small heart. */
const ICON_PETAL = "M12 10.4C9.7 9.5 8.9 5.7 10.8 3.3L12 4.7L13.2 3.3C15.1 5.7 14.3 9.5 12 10.4Z";

export const cherry: Scene = {
  Scenery,
  Drift,
  Celebrate,
  Icon: ({ color, size }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {[0, 72, 144, 216, 288].map((a) => (
        <Path key={a} d={ICON_PETAL} stroke={color} strokeWidth={1.6} strokeLinejoin="round" fill="none" transform={`rotate(${a} 12 12)`} />
      ))}
      <Circle cx={12} cy={12} r={1.3} fill={color} />
    </Svg>
  ),
};
