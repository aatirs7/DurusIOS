import { useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Ellipse, Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { flowerPath, layout, light, scenery } from "./art/jasmine";
import type { Scene } from "./types";

/*
  Damascus jasmine (owner, 25 Dec). A courtyard house in Damascus in the late
  golden afternoon: the far wall in ablaq, cream and basalt by turns, the
  great pointed liwan, a lemon tree in a stone planter, the octagonal basin
  with its small jet, and jasmine everywhere, over the cornice and hanging in
  the top corners. The drawing is art/jasmine; this file lays it on the
  screen and gives it what moves:

  Scenery    the still drawing; the low sun's warmth breathing and drifting
             very slowly over it; rings spreading on the basin from the jet,
             and glints coming and going on the water.
  Drift      a dozen jasmine flowers falling slowly, turning as they go.
  Celebrate  the courtyard again, the light warming to full, the water
             catching the sun, and a shower of jasmine dropping off the vine
             over the cornice to settle on the paving and the water; then it
             rests.
*/
const C = SCENE_ART.jasmine;

const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/* The still drawing. */
function Still({ w, h }: { w: number; h: number }) {
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  return <SvgXml testID="jasmine-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* The low sun's warmth laid over the court: `v` is how strong, `x` how far it has drifted. */
function Light({ w, h, v, x }: { w: number; h: number; v: SharedValue<number>; x: SharedValue<number> }) {
  const xml = useMemo(() => wrap(w, h, light(w, h)), [w, h]);
  const st = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateX: x.value }] }));
  return (
    <Animated.View testID="jasmine-light" pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <SvgXml xml={xml} width={w} height={h} />
    </Animated.View>
  );
}

/* ---------- The water ---------- */

const RINGS = 3;
const RING_MS = 4200;

/* One ring spreading from the jet across the basin, fading as it widens. */
function Ring({ k, w, h }: { k: number; w: number; h: number }) {
  const L = layout(w, h);
  const rx = L.R * 0.74;
  const ry = rx * 0.3;
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay((k * RING_MS) / RINGS, withRepeat(withTiming(1, { duration: RING_MS, easing: Easing.out(Easing.quad) }), -1, false));
  }, [v, k]);
  const st = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? (1 - v.value) * 0.8 : 0,
    transform: [{ scale: 0.12 + v.value * 0.88 }],
  }));
  return (
    <Animated.View testID="jasmine-ring" pointerEvents="none" style={[{ position: "absolute", left: L.bx - rx - 2, top: L.by + L.R * 0.02 - ry - 2, width: rx * 2 + 4, height: ry * 2 + 4 }, st]}>
      <Svg width={rx * 2 + 4} height={ry * 2 + 4}>
        <Ellipse cx={rx + 2} cy={ry + 2} rx={rx} ry={ry} fill="none" stroke={C.glint} strokeWidth={1.1} />
      </Svg>
    </Animated.View>
  );
}

/* Where the glints play on the water, as fractions of the basin: across and back. */
const GLINTS = [
  { x: -0.5, y: 0.1, size: 9, ms: 1700, wait: 2300, at: 0 },
  { x: 0.42, y: 0.05, size: 7, ms: 1500, wait: 3100, at: 900 },
  { x: -0.18, y: 0.16, size: 8, ms: 1900, wait: 2700, at: 1800 },
  { x: 0.2, y: 0.17, size: 10, ms: 1600, wait: 3400, at: 400 },
  { x: -0.34, y: -0.02, size: 6, ms: 1400, wait: 2900, at: 2600 },
  { x: 0.58, y: 0.12, size: 7, ms: 1800, wait: 2500, at: 1300 },
];

function Spark({ size }: { size: number }) {
  const c = size / 2;
  const a = size * 0.1;
  return (
    <Svg width={size} height={size}>
      <Path d={`M${c} 0Q${c + a} ${c - a} ${size} ${c}Q${c + a} ${c + a} ${c} ${size}Q${c - a} ${c + a} 0 ${c}Q${c - a} ${c - a} ${c} 0Z`} fill={C.glint} />
    </Svg>
  );
}

/* One glint: it brightens and fades on its own beat. `t`, when given, is the celebration's clock instead, and it then rests lit. */
function Glint({ k, w, h, still, t }: { k: number; w: number; h: number; still: boolean; t?: SharedValue<number> }) {
  const g = GLINTS[k];
  const L = layout(w, h);
  const rest = k % 2 ? 0.55 : 0.85;
  const v = useSharedValue(still ? rest : 0);
  useEffect(() => {
    if (still || t) {
      v.value = still ? rest : 0;
      return;
    }
    v.value = withDelay(g.at, withRepeat(withSequence(withTiming(1, { duration: g.ms, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: g.ms, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: g.wait })), -1, false));
  }, [v, still, t, rest, g.at, g.ms, g.wait]);
  const phase = k * 0.29;
  const st = useAnimatedStyle(() => {
    let o = v.value;
    if (t) {
      const p = t.value;
      const flash = Math.max(0, Math.sin((p * 3 + phase) * 6.283));
      const hand = Math.max(0, Math.min(1, (p - 0.66) * 3));
      o = still ? rest : flash * (1 - hand) * Math.min(1, p * 5) + rest * hand;
    }
    return { opacity: o, transform: [{ scale: 0.5 + 0.5 * o }] };
  });
  const s = g.size * Math.max(0.8, L.R / 80);
  return (
    <Animated.View testID="jasmine-glint" pointerEvents="none" style={[{ position: "absolute", left: L.bx + g.x * L.R - s / 2, top: L.by + g.y * L.R - s / 2, width: s, height: s }, st]}>
      <Spark size={s} />
    </Animated.View>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  /* The warmth: a slow breath, and a slower drift side to side, as the sun moves. Held halfway under Reduce Motion. */
  const v = useSharedValue(0.6);
  const x = useSharedValue(0);
  useEffect(() => {
    if (still) {
      v.value = 0.6;
      x.value = 0;
      return;
    }
    v.value = withSequence(withTiming(0.4, { duration: 1 }), withRepeat(withTiming(0.95, { duration: 7600, easing: Easing.inOut(Easing.sin) }), -1, true));
    x.value = withSequence(withTiming(-w * 0.025, { duration: 1 }), withRepeat(withTiming(w * 0.025, { duration: 19000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [still, v, x, w]);
  return (
    <>
      <Still w={w} h={h} />
      <Light w={w} h={h} v={v} x={x} />
      {still ? null : Array.from({ length: RINGS }, (_, k) => <Ring key={k} k={k} w={w} h={h} />)}
      {GLINTS.map((_, k) => (
        <Glint key={k} k={k} w={w} h={h} still={still} />
      ))}
    </>
  );
}

/* ---------- Drift: jasmine flowers falling ---------- */

const FALLS = 12;

/* Fixed and scattered, more of them near the sides where the vines hang: 22 to 33 s down the screen, each turning its own way. */
const FALL = Array.from({ length: FALLS }, (_, k) => {
  const r = (k * 0.618034 + 0.13) % 1;
  return {
    x: k % 3 === 2 ? 0.3 + r * 0.4 : r < 0.5 ? r * 0.56 : 0.72 + (r - 0.5) * 0.56,
    ms: 22000 + ((k * 3779) % 11000),
    delay: (k * 2311) % 17000,
    size: 4.2 + ((k * 31) % 5) * 0.55,
    swing: 12 + ((k * 17) % 4) * 6,
    pace: 3.1416 * (1 + (k % 3)),
    turn: (k % 2 ? 1 : -1) * (160 + ((k * 53) % 200)),
  };
});

/* A jasmine flower: five slender petals, a blush edge and a warm eye. */
function Blossom({ size }: { size: number }) {
  const box = size * 2.6;
  const c = box / 2;
  return (
    <Svg width={box} height={box}>
      <Path d={flowerPath(c, c, size, -Math.PI / 2)} fill={C.blossom} stroke={C.blush} strokeWidth={0.7} />
      <Circle cx={c} cy={c} r={size * 0.18} fill={C.heart} />
    </Svg>
  );
}

function Fall({ k, w, h }: { k: number; w: number; h: number }) {
  const d = FALL[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const fall = h + 50;
  const { swing, pace, turn } = d;
  const st = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.95 : 0,
    transform: [{ translateX: x0 + Math.sin(v.value * pace + x0) * swing }, { translateY: -24 + v.value * fall }, { rotate: `${v.value * turn}deg` }],
  }));
  return (
    <Animated.View testID="jasmine-fall" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <Blossom size={d.size} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {FALL.map((_, k) => (
        <Fall key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate ---------- */

const MOMENT = 4200;

/*
  The shower: flowers let go of the vine over the cornice and settle on the
  paving and the water, all of it below the wall's top, so none crosses the
  name. `x` across the width, `rest` where it lies as a share of the way from
  the floor line to the foot, `from` when it lets go.
*/
const SHOWER = Array.from({ length: 16 }, (_, k) => {
  const r = (k * 0.381966 + 0.05) % 1;
  return {
    x: 0.05 + ((k * 0.618034 + 0.21) % 1) * 0.9,
    rest: 0.12 + r * 0.62,
    size: 3.8 + ((k * 31) % 5) * 0.5,
    swing: 8 + ((k * 17) % 4) * 4,
    pace: 3.1416 * (1 + (k % 3)),
    turn: (k % 2 ? 1 : -1) * (90 + ((k * 41) % 160)),
    from: ((k * 5) % 16) / 16 / 2.6,
  };
});

/* One flower of the shower: it shows, falls slowly turning, and comes to rest where it will stay. */
function Settling({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const d = SHOWER[k];
  const L = layout(w, h);
  const foot = Math.min(h - 70, L.fy + (h - L.fy) * 0.9);
  const x0 = d.x * w;
  const y1 = L.fy + (foot - L.fy) * d.rest;
  const y0 = L.top + L.H * 0.05;
  const box = d.size * 2.6;
  const { swing, pace, turn, from } = d;
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - from) / (1 - from)));
    const e = 1 - (1 - p) * (1 - p);
    return {
      opacity: Math.min(1, p * 5) * 0.96,
      transform: [{ translateX: x0 + Math.sin(p * pace) * swing * (1 - e) }, { translateY: y0 + (y1 - y0) * e }, { rotate: `${e * turn}deg` }],
    };
  });
  return (
    <Animated.View testID="jasmine-settling" pointerEvents="none" style={[{ position: "absolute", top: -box / 2, left: -box / 2 }, st]}>
      <Blossom size={d.size} />
    </Animated.View>
  );
}

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  /* One clock for the shower and the water, and the light warming on its own ease. */
  const t = useSharedValue(still ? 1 : 0);
  const v = useSharedValue(still ? 1 : 0.3);
  const x = useSharedValue(0);
  useEffect(() => {
    if (still) {
      t.value = 1;
      v.value = 1;
      return;
    }
    t.value = withTiming(1, { duration: MOMENT, easing: Easing.linear });
    v.value = withDelay(500, withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.cubic) }));
  }, [still, t, v]);
  return (
    <>
      <Still w={w} h={h} />
      <Light w={w} h={h} v={v} x={x} />
      {GLINTS.map((_, k) => (
        <Glint key={k} k={k} w={w} h={h} still={still} t={t} />
      ))}
      {SHOWER.map((_, k) => (
        <Settling key={k} k={k} t={t} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Icon: a five petaled jasmine flower ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={flowerPath(12, 12, 10, -Math.PI / 2)} stroke={color} strokeWidth={1.5} strokeLinejoin="round" fill="none" />
      <Circle cx={12} cy={12} r={1.6} fill={color} />
    </Svg>
  );
}

export const jasmine: Scene = { Scenery, Drift, Celebrate, Icon };
