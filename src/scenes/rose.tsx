import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, Path, RadialGradient, Stop, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { PETAL_D, PETAL_FOLD, PETAL_TONES, bloom, bloomSpots, scenery } from "./art/rose";
import type { Scene } from "./types";

/*
  The Rose garden (owner, 17 Dec): a walled garden at golden hour. The still
  picture is ./art/rose (a low stone wall, a trellis arch, dense rose bushes
  and a spray of climber in each top corner), drawn once as markup. Here are
  the few things that move: the low sun's light swelling and settling over
  the wall, rose petals drifting slowly across on the evening air, and the
  celebration, where petals cross the whole screen while six roses open by
  the foot and in the top corners, and then it rests.
*/
const A = SCENE_ART.rose;

const wrap = (w: number, h: number, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;

/* The low sun, breathing: a soft gold light over the wall at the left. Opacity only, and no glass under it. */
function Sun({ w, h }: { w: number; h: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 7600, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [t]);
  const st = useAnimatedStyle(() => ({ opacity: 0.15 + 0.85 * t.value }));
  const size = Math.round(Math.min(w * 1.1, h * 0.6));
  return (
    <Animated.View testID="rose-sun" pointerEvents="none" style={[{ position: "absolute", left: w * 0.3 - size / 2, top: h * 0.75 - size / 2, width: size, height: size }, st]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="rose-sun-breath" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={A.gold} stopOpacity={0.3} />
            <Stop offset="0.5" stopColor={A.gold} stopOpacity={0.1} />
            <Stop offset="1" stopColor={A.gold} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#rose-sun-breath)" />
      </Svg>
    </Animated.View>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SvgXml testID="rose-scenery" xml={xml} width={w} height={h} />
      {still ? null : <Sun w={w} h={h} />}
    </View>
  );
}

/* One rose petal, cupped: its shape and the fold down its middle. */
function PetalShape({ size, tone }: { size: number; tone: number }) {
  const c = PETAL_TONES[tone % PETAL_TONES.length];
  return (
    <Svg width={size * 2} height={size * 2} viewBox="-10 -10 20 20">
      <Path d={PETAL_D} fill={c.fill} />
      <Path d={PETAL_FOLD} fill={c.fold} opacity={0.35} />
    </Svg>
  );
}

/* ---------- Drift: petals crossing slowly on the evening air ---------- */

const DRIFT = Array.from({ length: 11 }, (_, k) => ({
  /* Where it enters at the left, as a share of the height, and how far it sinks on the way over. */
  y: 0.04 + ((k * 0.618034 + 0.21) % 1) * 0.72,
  sink: 0.08 + ((k * 37) % 9) * 0.012,
  ms: 17000 + ((k * 3779) % 9000),
  delay: (k * 2311) % 15000,
  size: 5 + ((k * 31) % 5),
  swing: 10 + ((k * 17) % 4) * 5,
  pace: 6.283 * (1 + (k % 3) * 0.5),
  turn: (k % 2 ? 1 : -1) * (200 + ((k * 53) % 4) * 60),
}));

function Drifting({ k, w, h }: { k: number; w: number; h: number }) {
  const d = DRIFT[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const y0 = d.y * h;
  const across = w + 60;
  const sink = d.sink * h;
  const { swing, pace, turn } = d;
  const st = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.9 : 0,
    transform: [{ translateX: -30 + v.value * across }, { translateY: y0 + v.value * sink + Math.sin(v.value * pace + y0) * swing }, { rotate: `${v.value * turn}deg` }],
  }));
  return (
    <Animated.View testID="rose-drift" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <PetalShape size={d.size} tone={k} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {DRIFT.map((_, k) => (
        <Drifting key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate: petals across the whole screen, roses opening ---------- */

const SHOWER = Array.from({ length: 18 }, (_, k) => {
  /* They enter above and below the name's band (40% to 60% of the height) and stay out of it. */
  const u = (k * 0.618034 + 0.4) % 1;
  return {
    y: k % 2 ? 0.03 + u * 0.26 : 0.63 + u * 0.24,
    sink: 0.03 + ((k * 37) % 7) * 0.006,
    ms: 3000 + ((k * 3779) % 1100),
    delay: (k * 733) % 1000,
    size: 6 + ((k * 31) % 6),
    swing: 8 + ((k * 17) % 4) * 3,
    turn: (k % 2 ? 1 : -1) * (160 + ((k * 53) % 4) * 50),
  };
});

/* One petal crossing once, slowing as it goes and fading out before it would stop. */
function Crossing({ k, w, h }: { k: number; w: number; h: number }) {
  const d = SHOWER[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withTiming(1, { duration: d.ms, easing: Easing.out(Easing.quad) }));
  }, [v, d.delay, d.ms]);
  const y0 = d.y * h;
  const across = w + 70;
  const sink = d.sink * h;
  const { swing, turn } = d;
  const st = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.value * 12, (1 - v.value) * 5) * 0.92,
    transform: [{ translateX: -36 + v.value * across }, { translateY: y0 + v.value * sink + Math.sin(v.value * 6.283 + y0) * swing }, { rotate: `${v.value * turn}deg` }],
  }));
  return (
    <Animated.View testID="rose-shower" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <PetalShape size={d.size} tone={k} />
    </Animated.View>
  );
}

type Spot = ReturnType<typeof bloomSpots>[number];

/* One rose opening: it swells from a bud's size and turns a little as it unfurls, easing to a stop. */
function Opening({ spot, k, still }: { spot: Spot; k: number; still: boolean }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    v.value = withDelay(500 + k * 330, withTiming(1, { duration: 1700, easing: Easing.out(Easing.cubic) }));
  }, [still, v, k]);
  const box = spot.r * 2.6;
  const xml = useMemo(() => wrap(box, box, bloom(spot.r, spot.tone, spot.rot)), [box, spot.r, spot.tone, spot.rot]);
  const turn = k % 2 ? 34 : -34;
  const st = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.value * 4),
    transform: [{ scale: 0.25 + 0.75 * v.value }, { rotate: `${(1 - v.value) * turn}deg` }],
  }));
  return (
    <Animated.View testID="rose-bloom" pointerEvents="none" style={[{ position: "absolute", left: spot.x - box / 2, top: spot.y - box / 2, width: box, height: box }, st]}>
      <SvgXml xml={xml} width={box} height={box} />
    </Animated.View>
  );
}

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  const spots = useMemo(() => bloomSpots(w, h), [w, h]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SvgXml testID="rose-garden" xml={xml} width={w} height={h} />
      {spots.map((spot, k) => (
        <Opening key={k} spot={spot} k={k} still={still} />
      ))}
      {still ? null : SHOWER.map((_, k) => <Crossing key={k} k={k} w={w} h={h} />)}
    </View>
  );
}

/* A rose from above: three outer petals lapping round, one inner turn, the furled heart. */
function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M8.1 7Q7.6 3.8 12.9 3A9 9 0 0 1 20.9 13.3M18.3 11.1Q21.3 12.3 19.3 17.3A9 9 0 0 1 6.5 19.1M9.6 17.9Q7.1 19.9 3.8 15.7A9 9 0 0 1 8.6 3.7M10.3 7.4A4.9 4.9 0 1 1 7.8 14.4M13.5 11.1A1.7 1.7 0 1 0 12.8 13.5"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export const rose: Scene = { Scenery, Drift, Celebrate, Icon };
