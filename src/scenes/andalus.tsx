import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Ellipse, Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { layout, passLift, passOpts, scenery, star, type Opts } from "./art/andalus";
import type { Scene } from "./types";

/*
  The Andalusian courtyard: an arcade of horseshoe arches, a low fountain,
  orange trees and a band of zellij along the foot (drawn in ./art/andalus).
  A few glints play on the fountain's water, orange blossom drifts down, and
  when a passage is memorized the fountain rises and the band's stars turn
  gold one after another, out from the middle.
*/
const A = SCENE_ART.andalus;

function Court({ w, h, o }: { w: number; h: number; o?: Opts }) {
  const foot = o?.foot;
  const k = o?.k;
  const bays = o?.bays;
  const far = o?.far;
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${scenery(w, h, { foot, k, bays, far })}</svg>`, [w, h, foot, k, bays, far]);
  return <SvgXml xml={xml} width={w} height={h} style={StyleSheet.absoluteFill} />;
}

/* ---------- Scenery: glints on the water ---------- */

/* Where each glint sits, from the fountain's middle, in the drawing's own units; the last two are up in the bowl. */
const GLINTS = [
  { dx: -30, dy: -1.5, up: false, ms: 2600, delay: 0 },
  { dx: 24, dy: 2, up: false, ms: 3100, delay: 900 },
  { dx: -14, dy: 0.5, up: true, ms: 2900, delay: 1500 },
  { dx: 19, dy: 0, up: true, ms: 3400, delay: 400 },
];

function Glint({ k, w, h }: { k: number; w: number; h: number }) {
  const g = GLINTS[k];
  const L = layout(w, h);
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(g.delay, withRepeat(withTiming(1, { duration: g.ms, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [v, g.delay, g.ms]);
  const st = useAnimatedStyle(() => ({ opacity: v.value * 0.95 }));
  const box = 9 * L.s;
  const c = box / 2;
  const x = L.cx + g.dx * L.s;
  const y = (g.up ? L.rimY : L.poolY) + g.dy * L.s;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: x - c, top: y - c, width: box, height: box }, st]}>
      <Svg width={box} height={box}>
        <Path d={`M${c} 0Q${c} ${c} ${box} ${c}Q${c} ${c} ${c} ${box}Q${c} ${c} 0 ${c}Q${c} ${c} ${c} 0Z`} fill={A.spray} />
      </Svg>
    </Animated.View>
  );
}

/* ---------- Drift: orange blossom ---------- */

const PETALS = Array.from({ length: 11 }, (_, k) => ({
  x: ((k * 0.618034 + 0.07) % 1) * 1.1 - 0.05,
  ms: 15000 + ((k * 3779) % 9000),
  delay: (k * 1931) % 13000,
  spin: k % 2 ? 1 : -1,
  size: 4.5 + ((k * 31) % 5) * 0.8,
  swing: 14 + ((k * 17) % 4) * 5,
}));

/* One blossom petal drifting down the screen, swaying and turning slowly as it goes. */
function Blossom({ k, w, h }: { k: number; w: number; h: number }) {
  const d = PETALS[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const fall = h + 60;
  const spin = d.spin;
  const swing = d.swing;
  const st = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.92 : 0,
    transform: [{ translateX: x0 + Math.sin(v.value * 9.42 + x0) * swing + v.value * 26 }, { translateY: -30 + v.value * fall }, { rotate: `${v.value * 300 * spin}deg` }],
  }));
  const box = d.size * 2 + 2;
  return (
    <Animated.View testID="andalus-petal" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <Svg width={box} height={box}>
        <Ellipse cx={box / 2} cy={box / 2} rx={d.size * 0.6} ry={d.size} fill={A.blush} />
        <Ellipse cx={box / 2} cy={box / 2 - d.size * 0.14} rx={d.size * 0.5} ry={d.size * 0.82} fill={A.blossom} />
      </Svg>
    </Animated.View>
  );
}

/* ---------- Celebrate: the fountain plays, the stars turn gold ---------- */

/* The pass moment's buttons sit at the foot, so the court stands a little higher and smaller there (passOpts). */
const PLAY_MS = 4200;

/* The fountain's arcs: how far out each lands, how high it climbs, and whether it falls past the bowl to the pool. */
const ARCS = [
  { dx: -15, up: 74, pool: false },
  { dx: 15, up: 74, pool: false },
  { dx: -31, up: 62, pool: false },
  { dx: 31, up: 62, pool: false },
  { dx: -49, up: 46, pool: true },
  { dx: 49, up: 46, pool: true },
];
/* Where the resting beads of water hang along each arc. */
const BEADS = [0.2, 0.44, 0.7, 0.9];

/* A point on an arc: p runs 0 to 1 from the jet to where the water lands. */
function arcAt(a: (typeof ARCS)[number], L: ReturnType<typeof layout>, lift: number, p: number) {
  const drop = (a.pool ? L.poolY : L.rimY) - L.jetY;
  return { x: L.cx + a.dx * L.s * p, y: L.jetY - 4 * a.up * lift * L.s * p * (1 - p) + drop * p * p };
}

const DROPS = Array.from({ length: 14 }, (_, k) => ({ arc: k % ARCS.length, phase: (k * 0.381966 + 0.11) % 1, size: 3 + (k % 3) * 0.7 }));

function Drop({ k, t, L, lift }: { k: number; t: SharedValue<number>; L: ReturnType<typeof layout>; lift: number }) {
  const d = DROPS[k];
  const a = ARCS[d.arc];
  const { phase } = d;
  const size = d.size * L.s;
  const x0 = L.cx - size / 2;
  const y0 = L.jetY - size / 2;
  const reach = a.dx * L.s;
  const up = a.up * lift * L.s;
  const drop = (a.pool ? L.poolY : L.rimY) - L.jetY;
  const st = useAnimatedStyle(() => {
    /* The water climbs as the fountain wakes, plays, and leaves as the picture comes to rest. */
    const a1 = Math.max(0, Math.min(1, (t.value - 0.03) / 0.3));
    const wake = a1 * a1 * (3 - 2 * a1);
    const a2 = Math.max(0, Math.min(1, (t.value - 0.78) / 0.16));
    const gone = 1 - a2 * a2 * (3 - 2 * a2);
    const p = (t.value * 3.5 + phase) % 1;
    const edge = Math.min(1, p / 0.1) * Math.min(1, (1 - p) / 0.12);
    const g = 0.35 + 0.65 * wake;
    return {
      opacity: Math.min(1, t.value / 0.06) * gone * edge * 0.95,
      transform: [{ translateX: x0 + reach * (0.5 + 0.5 * wake) * p }, { translateY: y0 - 4 * up * g * p * (1 - p) + drop * p * p }],
    };
  });
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: size, height: size, borderRadius: size / 2, backgroundColor: A.spray, borderWidth: 0.6 * L.s, borderColor: A.water }, st]} />;
}

/* One star of the band, lit: gold with a pale heart and a soft light round it. */
function Lit({ i, t, L }: { i: number; t: SharedValue<number>; L: ReturnType<typeof layout> }) {
  const p = L.stars[i];
  const mid = (L.n - 1) / 2;
  /* Out from the middle, the pair on each side together. */
  const from = 0.2 + 0.5 * (Math.abs(i - mid) / Math.max(1, mid));
  const st = useAnimatedStyle(() => {
    const c = Math.max(0, Math.min(1, (t.value - from) / 0.13));
    return { opacity: c * c * (3 - 2 * c) };
  });
  const box = L.pitch + 8 * L.s;
  const c = box / 2;
  return (
    <Animated.View testID="andalus-lit" pointerEvents="none" style={[{ position: "absolute", left: p.x - c, top: p.y - c, width: box, height: box }, st]}>
      <Svg width={box} height={box}>
        <Circle cx={c} cy={c} r={p.r * 0.97} fill={A.glow} opacity={0.6} />
        <Path d={star(c, c, p.r)} fill={A.tileGold} />
        <Path d={star(c, c, p.r * 0.6, Math.PI / 8)} fill={A.glow} />
        <Path d={star(c, c, p.r * 0.3)} fill={A.tileBlue} />
      </Svg>
    </Animated.View>
  );
}

function Play({ w, h, still }: { w: number; h: number; still: boolean }) {
  const o = useMemo(() => passOpts(w, h), [w, h]);
  const L = useMemo(() => layout(w, h, o), [w, h, o]);
  const lift = useMemo(() => passLift(w, h), [w, h]);
  const t = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    t.value = withDelay(350, withTiming(1, { duration: PLAY_MS, easing: Easing.linear }));
  }, [still, t]);
  /* The standing arcs arrive once the water has climbed; the beads once the moving drops leave. */
  const arcs = useAnimatedStyle(() => {
    const c = Math.max(0, Math.min(1, (t.value - 0.24) / 0.22));
    return { opacity: c * c * (3 - 2 * c) };
  });
  const beads = useAnimatedStyle(() => {
    const c = Math.max(0, Math.min(1, (t.value - 0.76) / 0.2));
    return { opacity: c * c * (3 - 2 * c) };
  });
  const lines = useMemo(
    () =>
      ARCS.map((a) => {
        let d = "";
        for (let j = 0; j <= 16; j++) {
          const q = arcAt(a, L, lift, j / 16);
          d += `${j ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
        }
        return d;
      }).join(""),
    [L, lift],
  );
  return (
    <>
      <Court w={w} h={h} o={o} />
      <Animated.View testID="andalus-arcs" pointerEvents="none" style={[StyleSheet.absoluteFill, arcs]}>
        <Svg width={w} height={h}>
          <Path d={lines} stroke={A.water} strokeWidth={2.6 * L.s} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.3} />
          <Path d={lines} stroke={A.spray} strokeWidth={1.3 * L.s} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.95} />
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, beads]}>
        <Svg width={w} height={h}>
          {ARCS.map((a, i) =>
            BEADS.map((b, j) => {
              const q = arcAt(a, L, lift, Math.min(0.96, b + ((i * 7 + j * 3) % 5) * 0.012));
              return <Circle key={`${i}-${j}`} cx={q.x} cy={q.y} r={(1.5 + ((i + j) % 3) * 0.35) * L.s} fill={A.spray} stroke={A.water} strokeWidth={0.5 * L.s} />;
            }),
          )}
        </Svg>
      </Animated.View>
      {still ? null : DROPS.map((_, k) => <Drop key={k} k={k} t={t} L={L} lift={lift} />)}
      {L.stars.map((_, i) => (
        <Lit key={i} i={i} t={t} L={L} />
      ))}
    </>
  );
}

export const andalus: Scene = {
  Scenery: ({ w, h, still }) => (
    <View testID="andalus-scenery" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Court w={w} h={h} />
      {still ? null : GLINTS.map((_, k) => <Glint key={k} k={k} w={w} h={h} />)}
    </View>
  ),
  Drift: ({ w, h }) => (
    <>
      {PETALS.map((_, k) => (
        <Blossom key={k} k={k} w={w} h={h} />
      ))}
    </>
  ),
  Celebrate: ({ w, h, still }) => (
    <View testID="andalus-celebrate" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Play w={w} h={h} still={still} />
    </View>
  ),
  /* An eight pointed star: two squares, one turned. */
  Icon: ({ color, size }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5.4 5.4h13.2v13.2H5.4z" stroke={color} strokeWidth={1.6} strokeLinejoin="round" fill="none" />
      <Path d="M12 2.7 21.3 12 12 21.3 2.7 12z" stroke={color} strokeWidth={1.6} strokeLinejoin="round" fill="none" />
      <Circle cx={12} cy={12} r={1.5} fill={color} />
    </Svg>
  ),
};
