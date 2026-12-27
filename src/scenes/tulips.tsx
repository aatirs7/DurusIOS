import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Ellipse, Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { SPLAY, bed, halo, layout, petals, scenery, type Tulip } from "./art/tulips";
import type { Scene } from "./types";

/*
  Ottoman tulips (owner, 25 Dec). Istanbul in spring: the old skyline across
  the Bosphorus, soft in the morning haze, a bed of slender Iznik tulips in
  front, and Iznik tile spandrels framing the top corners. The drawing is
  art/tulips; this file lays it on the screen and gives it life:

  Scenery    the still drawing; the front row of tulips opening and closing a
             little with the light, a slow wave across the bed; glints of sun
             coming and going on the water.
  Drift      a dozen tulip petals carried slowly across on the breeze.
  Celebrate  the tulips open fully one after another across the bed, each
             with a soft light behind it, then rest open.
*/
const C = SCENE_ART.tulips;

const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/* The still drawing, the front row's heads left out (they are laid on below). */
function Still({ w, h }: { w: number; h: number }) {
  const xml = useMemo(() => wrap(w, h, scenery(w, h, { front: false })), [w, h]);
  return <SvgXml testID="tulips-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* The front row, left to right, with the place each holds in the wave. */
function useFront(w: number, h: number) {
  return useMemo(() => {
    const f = bed(w, h).filter((t) => t.front);
    const xs = f.map((t) => t.x).sort((a, b) => a - b);
    return f.map((t) => ({ t, rank: xs.indexOf(t.x) / Math.max(1, f.length - 1) }));
  }, [w, h]);
}

/* One petal layer of a head, in a box centered on the cup, so turning the box turns the petal about the cup. */
function Layer({ body, R }: { body: string; R: number }) {
  const xml = useMemo(() => wrap(R * 2, R * 2, `<g transform="translate(${R} ${R})">${body}</g>`), [body, R]);
  return <SvgXml xml={xml} width={R * 2} height={R * 2} />;
}

/*
  How open a front row head is, 0 to 1, read off the clock `v`. Breathing
  (`opens` 0): a little open and back, `at` its place in the wave of light.
  Opening (`opens` 1): from nearly closed to fully open, starting at `at`.
*/
type Motion = { v: SharedValue<number>; opens: 0 | 1; at: number };

/*
  A front row head laid over the drawing: its back petals and middle petal
  hold still, the two side petals turn outward about the cup.
*/
function Head({ t, R, v, opens, at }: { t: Tulip; R: number } & Motion) {
  const p = useMemo(() => petals(t.size, t.kind), [t.size, t.kind]);
  const box = { position: "absolute" as const, left: 0, top: 0, width: R * 2, height: R * 2 };
  const left = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (v.value - at) / 0.3));
    const o = opens ? 0.06 + 0.94 * q * q * (3 - 2 * q) : 0.03 + 0.22 * (0.5 + 0.5 * Math.sin((v.value - at) * 6.2832));
    return { transform: [{ rotate: `${-o * SPLAY}deg` }] };
  });
  const right = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (v.value - at) / 0.3));
    const o = opens ? 0.06 + 0.94 * q * q * (3 - 2 * q) : 0.03 + 0.22 * (0.5 + 0.5 * Math.sin((v.value - at) * 6.2832));
    return { transform: [{ rotate: `${o * SPLAY}deg` }] };
  });
  return (
    <View testID="tulips-head" pointerEvents="none" style={{ position: "absolute", left: t.x - R, top: t.y - R, width: R * 2, height: R * 2, transform: [{ rotate: `${t.angle}deg` }] }}>
      <View style={box}>
        <Layer body={p.back} R={R} />
      </View>
      <Animated.View style={[box, left]}>
        <Layer body={p.left} R={R} />
      </Animated.View>
      <Animated.View style={[box, right]}>
        <Layer body={p.right} R={R} />
      </Animated.View>
      <View style={box}>
        <Layer body={p.mid} R={R} />
      </View>
    </View>
  );
}

/* The soft light behind a head as it opens in the celebration, centered on the flower. */
function Halo({ t, v, at }: { t: Tulip; v: SharedValue<number>; at: number }) {
  const r = t.size * 0.62;
  const xml = useMemo(() => wrap(r * 2, r * 2, halo(r)), [r]);
  const rad = (t.angle * Math.PI) / 180;
  const cx = t.x + Math.sin(rad) * t.size * 0.5;
  const cy = t.y - Math.cos(rad) * t.size * 0.5;
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (v.value - at) / 0.3));
    const g = q * q * (3 - 2 * q);
    return { opacity: g * 0.6, transform: [{ scale: 0.6 + 0.4 * g }] };
  });
  return (
    <Animated.View testID="tulips-halo" pointerEvents="none" style={[{ position: "absolute", left: cx - r, top: cy - r, width: r * 2, height: r * 2 }, st]}>
      <SvgXml xml={xml} width={r * 2} height={r * 2} />
    </Animated.View>
  );
}

/* ---------- Glints of sun on the water ---------- */

const GLINTS = Array.from({ length: 8 }, (_, k) => ({
  x: 0.08 + ((k * 0.618034 + 0.13) % 1) * 0.84,
  y: ((k * 0.381966 + 0.21) % 1) * 0.92,
  len: 12 + ((k * 7) % 5) * 4,
  ms: 4200 + ((k * 1733) % 3000),
  delay: (k * 1291) % 5200,
}));

/* The band of water the glints keep to: below the far shore, above the tallest back row tulip. */
function waterBand(w: number, h: number) {
  const L = layout(w, h);
  const top = L.shore + h * 0.008;
  const low = Math.min(L.parapet - 4, ...bed(w, h).filter((t) => !t.front).map((t) => t.y - t.size - 6));
  return { top, low: Math.max(top + 4, low) };
}

function Glint({ k, w, h }: { k: number; w: number; h: number }) {
  const g = GLINTS[k];
  const band = useMemo(() => waterBand(w, h), [w, h]);
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(g.delay, withRepeat(withTiming(1, { duration: g.ms, easing: Easing.inOut(Easing.sin) }), -1, false));
  }, [v, g.delay, g.ms]);
  const x0 = g.x * w - g.len / 2;
  const y0 = band.top + g.y * (band.low - band.top) - 2;
  const st = useAnimatedStyle(() => {
    const s = Math.sin(v.value * Math.PI);
    return { opacity: s * s * 0.95, transform: [{ translateX: x0 + (v.value - 0.5) * 12 }, { translateY: y0 }] };
  });
  return (
    <Animated.View testID="tulips-glint" pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, st]}>
      <Svg width={g.len} height={4}>
        <Ellipse cx={g.len / 2} cy={2} rx={g.len / 2} ry={1.3} fill={C.glint} />
      </Svg>
    </Animated.View>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const front = useFront(w, h);
  /* One slow clock for the breathing, 14 s a breath. Held part open under Reduce Motion. */
  const v = useSharedValue(0.25);
  useEffect(() => {
    if (still) {
      v.value = 0.25;
      return;
    }
    v.value = withRepeat(withTiming(1.25, { duration: 14000, easing: Easing.linear }), -1, false);
  }, [still, v]);
  return (
    <>
      <Still w={w} h={h} />
      {front.map(({ t, rank }, k) => (
        <Head key={k} t={t} R={t.size * 1.3} v={v} opens={0} at={rank * 0.35} />
      ))}
      {still ? null : GLINTS.map((_, k) => <Glint key={k} k={k} w={w} h={h} />)}
    </>
  );
}

/* ---------- Drift: tulip petals on the breeze ---------- */

const PETALS = 12;

const PETAL = Array.from({ length: PETALS }, (_, k) => ({
  x: ((k * 0.618034 + 0.17) % 1) * 1.1 - 0.25,
  ms: 19000 + ((k * 3779) % 9000),
  delay: (k * 2311) % 16000,
  size: 9 + ((k * 31) % 5) * 1.6,
  swing: 8 + ((k * 17) % 4) * 4,
  pace: 6.283 * (1 + (k % 2)),
  turn: (k % 2 ? 1 : -1) * (200 + ((k * 53) % 160)),
  tint: [C.red, C.crimson, C.cream, C.red][k % 4],
}));

/* A single almond petal with a lighter edge. */
function PetalShape({ size, tint }: { size: number; tint: string }) {
  const w = size * 0.5;
  return (
    <Svg width={w} height={size}>
      <Path d={`M${w / 2} 0C${w} ${size * 0.3} ${w} ${size * 0.72} ${w / 2} ${size}C0 ${size * 0.72} 0 ${size * 0.3} ${w / 2} 0Z`} fill={tint} />
      <Path d={`M${w / 2} ${size * 0.12}Q${w * 0.62} ${size * 0.5} ${w / 2} ${size * 0.88}`} stroke={C.glow} strokeWidth={0.8} fill="none" opacity={0.5} />
    </Svg>
  );
}

function Petal({ k, w, h }: { k: number; w: number; h: number }) {
  const d = PETAL[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const across = w * 0.32;
  const fall = h + 40;
  const { swing, pace, turn } = d;
  const st = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.88 : 0,
    transform: [{ translateX: x0 + v.value * across + Math.sin(v.value * pace + x0) * swing }, { translateY: -20 + v.value * fall }, { rotate: `${v.value * turn}deg` }],
  }));
  return (
    <Animated.View testID="tulips-petal" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <PetalShape size={d.size} tint={d.tint} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {PETAL.map((_, k) => (
        <Petal key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate ---------- */

const MOMENT = 4200;

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  const front = useFront(w, h);
  /* One clock: each tulip opens in its turn across the bed. All open under Reduce Motion. */
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      v.value = 1;
      return;
    }
    v.value = withTiming(1, { duration: MOMENT, easing: Easing.linear });
  }, [still, v]);
  return (
    <>
      <Still w={w} h={h} />
      {/* All the lights first, so none falls over a neighbor's petals. */}
      {front.map(({ t, rank }, k) => (
        <Halo key={k} t={t} v={v} at={0.06 + rank * 0.5} />
      ))}
      {front.map(({ t, rank }, k) => (
        <Head key={k} t={t} R={t.size * 1.3} v={v} opens={1} at={0.06 + rank * 0.5} />
      ))}
    </>
  );
}

/* ---------- Icon: an Ottoman tulip, drawn in outline ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2.6C14.6 5.4 14.9 10.4 12 14.2C9.1 10.4 9.4 5.4 12 2.6ZM11.6 14C8.4 13.4 6.6 10.2 7 4.6C8.2 7.2 9.1 8.4 9.9 9.1M12.4 14C15.6 13.4 17.4 10.2 17 4.6C15.8 7.2 14.9 8.4 14.1 9.1M12 14.2V21.4M12 19.6C10.4 17.4 8.4 16.6 6.4 16.8C7.8 18.6 9.6 19.6 12 19.6Z"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export const tulips: Scene = { Scenery, Drift, Celebrate, Icon };
