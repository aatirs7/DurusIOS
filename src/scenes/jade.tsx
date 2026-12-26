import { useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Ellipse, Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { mist, petalPath, raftPath, scenery, sunburst } from "./art/jade";
import type { Scene } from "./types";

/*
  Jade mountains (owner, 25 Dec). The karst peaks of southern China as a soft
  ink wash painting: ranges of tall round peaks dissolving into mist, a river
  winding toward us, and on its bank a mosque in the Chinese manner, its
  tower of green tiled, upturned eaves among the trees. A branch of plum
  blossom reaches in from the top right corner. The drawing is art/jade; this
  file lays it on the screen and gives it what moves:

  Scenery    the still drawing, and two bands of mist sliding slowly sideways
             between the ranges, each at its own pace.
  Drift      a small bamboo raft drifting down the river toward us, now and
             then, and plum petals carried down and to the left on the air.
  Celebrate  the sun breaks through, the mist parts to either side, and
             petals swirl down and settle above and below the middle; then it
             rests.
*/
const C = SCENE_ART.jade;
const TINTS = [C.petal, C.blossom, C.blossomDeep, C.petal, C.blossom] as const;

const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/* The still drawing. */
function Still({ w, h }: { w: number; h: number }) {
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  return <SvgXml testID="jade-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* One band of mist, 1.5 screens wide, laid from a quarter screen off the left. `x` moves it, in screen widths; `o` is how thick it lies. */
function Mist({ w, h, which, x, o }: { w: number; h: number; which: 0 | 1; x: SharedValue<number>; o: SharedValue<number> }) {
  const W = w * 1.5;
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}">${mist(w, h, which)}</svg>`, [w, h, W, which]);
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateX: x.value * w }] }));
  return (
    <Animated.View testID="jade-mist" pointerEvents="none" style={[{ position: "absolute", top: 0, left: -w * 0.25, width: W, height: h }, st]}>
      <SvgXml xml={xml} width={W} height={h} />
    </Animated.View>
  );
}

/* How far each band slides either way, in screen widths, and how long one crossing takes. */
const SLIDE = [0.09, 0.07] as const;
const SLIDE_MS = [29000, 37000] as const;

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const a = useSharedValue(still ? 0 : -SLIDE[0]);
  const b = useSharedValue(still ? 0 : SLIDE[1]);
  const o = useSharedValue(1);
  useEffect(() => {
    if (still) {
      a.value = 0;
      b.value = 0;
      return;
    }
    /* The two bands slide opposite ways, slowly, easing at each turn. */
    a.value = -SLIDE[0];
    b.value = SLIDE[1];
    a.value = withRepeat(withTiming(SLIDE[0], { duration: SLIDE_MS[0], easing: Easing.inOut(Easing.sin) }), -1, true);
    b.value = withRepeat(withTiming(-SLIDE[1], { duration: SLIDE_MS[1], easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [still, a, b]);
  return (
    <>
      <Still w={w} h={h} />
      <Mist w={w} h={h} which={0} x={a} o={o} />
      <Mist w={w} h={h} which={1} x={b} o={o} />
    </>
  );
}

/* ---------- Drift: the raft and the petals ---------- */

/* A small bamboo raft: a long low deck of poles, a cane awning arched over its middle, a faint wake below. Drawn in a 48 by 22 box. */
const RAFT_W = 48;
const RAFT_H = 22;
function RaftShape() {
  return (
    <Svg width={RAFT_W} height={RAFT_H} viewBox="0 0 48 22">
      <Ellipse cx={24} cy={17.6} rx={23} ry={2.6} fill={C.ripple} opacity={0.75} />
      <Path d="M16 12.6C16 6.4 19.4 3.6 24 3.6S32 6.4 32 12.6H29.6C29.6 8 27.4 5.8 24 5.8S18.4 8 18.4 12.6Z" fill={C.raftDeep} />
      <Path d="M17.2 12.6C17.2 7.2 20.2 4.7 24 4.7S30.8 7.2 30.8 12.6" fill={C.raft} opacity={0.85} />
      <Path d="M2 11.4Q4 15.6 9 15.8H39Q44 15.6 46 11.4L44.6 11.2Q42 13.2 38.6 13.2H9.4Q6 13.2 3.4 11.2Z" fill={C.raftDeep} />
      <Path d="M3.4 11.2Q6 13.2 9.4 13.2H38.6Q42 13.2 44.6 11.2L43.4 11Q40.6 12.2 38 12.2H10Q7 12.2 4.6 11Z" fill={C.raft} />
      <Path d="M8 9.6V12.6M40 9.4V12.4" stroke={C.raftDeep} strokeWidth={1.1} strokeLinecap="round" />
    </Svg>
  );
}

/* The raft's whole round: it drifts down while v runs 0 to 1, then rests out of sight while v runs on to the end. */
const RAFT_MS = 64000;
const RAFT_REST = 0.3;

function Raft({ w, h }: { w: number; h: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(3000, withRepeat(withTiming(1 + RAFT_REST, { duration: RAFT_MS * (1 + RAFT_REST), easing: Easing.linear }), -1, false));
  }, [v]);
  const { x0, y0, x1, y1, x2, y2 } = raftPath(w, h);
  const big = Math.min(w / 393, h / 852);
  const st = useAnimatedStyle(() => {
    const t = Math.min(1, v.value);
    const m = 1 - t;
    const x = m * m * x0 + 2 * t * m * x1 + t * t * x2;
    const y = m * m * y0 + 2 * t * m * y1 + t * t * y2;
    /* Small in the distance, nearer and larger as it comes; it fades in out of the mist and fades away near the shore. */
    const s = (0.42 + 0.68 * t) * big;
    const show = v.value <= 0 || v.value >= 1 ? 0 : Math.min(1, v.value / 0.08, (1 - v.value) / 0.1);
    return {
      opacity: show,
      transform: [{ translateX: x - RAFT_W / 2 }, { translateY: y - RAFT_H * 0.7 }, { scale: s }],
    };
  });
  return (
    <Animated.View testID="jade-raft" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <RaftShape />
    </Animated.View>
  );
}

/* One plum petal, drawn once; the view around it is what moves. */
function PetalShape({ size, color }: { size: number; color: string }) {
  const d = useMemo(() => petalPath(size), [size]);
  return (
    <Svg width={size} height={size}>
      <Path d={d} fill={color} />
    </Svg>
  );
}

/* Petals leave mostly from the branch side, top right, and the air carries them down and to the left. */
const DRIFT = Array.from({ length: 10 }, (_, k) => ({
  x: 0.2 + ((k * 0.618034 + 0.13) % 1) * 0.95,
  ms: 15000 + ((k * 3779) % 9000),
  delay: (k * 1931) % 14000,
  spin: k % 2 ? 1 : -1,
  size: 8 + ((k * 31) % 6),
  slide: -(60 + ((k * 47) % 90)),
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
  const fall = h + 50;
  const { slide, swing, spin, turns } = d;
  const st = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.9 : 0,
    transform: [{ translateX: x0 + v.value * slide + Math.sin(v.value * 8.2 + x0) * swing }, { translateY: -24 + v.value * fall }, { rotate: `${v.value * 360 * turns * spin}deg` }],
  }));
  return (
    <Animated.View testID="jade-petal" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <PetalShape size={d.size} color={d.color} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      <Raft w={w} h={h} />
      {DRIFT.map((_, k) => (
        <DriftPetal key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate ---------- */

const MOMENT = 4200;

/*
  Where the petals come to rest: above the middle and below it, never across
  it (40% to 60% of the height stays clear). Each swirls about its resting
  place on a circle that shrinks to nothing, so none crosses the middle.
*/
const SETTLE = Array.from({ length: 14 }, (_, k) => {
  const high = k % 7 < 4;
  const r = (k * 0.381966 + 0.07) % 1;
  return {
    x: 0.06 + ((k * 0.618034 + 0.21) % 1) * 0.88,
    y: high ? 0.06 + r * 0.27 : 0.71 + r * 0.14,
    fall: high ? 0.06 + ((k * 13) % 5) * 0.012 : 0.02 + ((k * 13) % 5) * 0.004,
    round: high ? 0.05 + ((k * 7) % 4) * 0.012 : 0.025 + ((k * 7) % 4) * 0.005,
    turn0: (k * 2.39996) % 6.283,
    turns: (1.2 + ((k * 11) % 4) * 0.25) * (k % 2 ? 1 : -1),
    size: 9 + ((k * 31) % 6),
    from: ((k * 5) % 14) / 14 / 3,
    color: TINTS[k % TINTS.length],
  };
});

function Settling({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const d = SETTLE[k];
  const x0 = d.x * w;
  const y0 = d.y * h;
  const fall = d.fall * h;
  const round = d.round * h;
  const { turn0, turns, from } = d;
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - from) / (1 - from)));
    /* Slowing to a stop: the circle closes and the fall eases out together. */
    const e = 1 - (1 - p) * (1 - p) * (1 - p);
    const a = turn0 + (1 - e) * turns * 6.283;
    const rad = round * (1 - e);
    return {
      opacity: Math.min(1, p * 4) * 0.92,
      transform: [{ translateX: x0 + Math.cos(a) * rad }, { translateY: y0 - (1 - e) * fall + Math.sin(a) * rad * 0.6 }, { rotate: `${a * 40 + p * 90}deg` }],
    };
  });
  return (
    <Animated.View testID="jade-settling" pointerEvents="none" style={[{ position: "absolute", top: -d.size / 2, left: -d.size / 2 }, st]}>
      <PetalShape size={d.size} color={d.color} />
    </Animated.View>
  );
}

/* The sun breaking through, laid over the drawing: `v` is how far, 0 to 1. */
function Sunburst({ w, h, v }: { w: number; h: number; v: SharedValue<number> }) {
  const xml = useMemo(() => wrap(w, h, sunburst(w, h)), [w, h]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View testID="jade-sunburst" pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <SvgXml xml={xml} width={w} height={h} />
    </Animated.View>
  );
}

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  /* One clock for the petals; the sun and the parting mist on their own eases. */
  const t = useSharedValue(still ? 1 : 0);
  const sun = useSharedValue(still ? 1 : 0);
  const part = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      t.value = 1;
      sun.value = 1;
      part.value = 1;
      return;
    }
    t.value = withTiming(1, { duration: MOMENT, easing: Easing.linear });
    sun.value = withDelay(300, withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.cubic) }));
    part.value = withDelay(500, withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }));
  }, [still, t, sun, part]);
  /* The mist draws aside: the bands slide apart to either side and thin. */
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  const o = useSharedValue(1);
  useEffect(() => {
    if (still) {
      a.value = -0.24;
      b.value = 0.24;
      o.value = 0.35;
      return;
    }
    a.value = withDelay(500, withTiming(-0.24, { duration: 3200, easing: Easing.inOut(Easing.sin) }));
    b.value = withDelay(500, withTiming(0.24, { duration: 3200, easing: Easing.inOut(Easing.sin) }));
    o.value = withDelay(500, withTiming(0.35, { duration: 3200, easing: Easing.inOut(Easing.sin) }));
  }, [still, a, b, o]);
  return (
    <>
      <Still w={w} h={h} />
      <Mist w={w} h={h} which={0} x={a} o={o} />
      <Mist w={w} h={h} which={1} x={b} o={o} />
      <Sunburst w={w} h={h} v={sun} />
      {SETTLE.map((_, k) => (
        <Settling key={k} k={k} t={t} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Icon: two peaks over a wave ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M2.8 16.6C4.6 16.6 5.4 4.6 8.6 4.6S11.6 13.4 13.2 13.4C14.6 13.4 15 8.4 17 8.4S19.6 16.6 21.2 16.6" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M2.8 20.2Q5.1 18.6 7.4 20.2T12 20.2T16.6 20.2T21.2 20.2" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export const jade: Scene = { Scenery, Drift, Celebrate, Icon };
