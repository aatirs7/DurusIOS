import { useEffect, useMemo } from "react";
import { View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

/*
  Fireworks over the lake (owner, 26 Dec: "Add fireworks to the Chicago
  lakefront"). Each shell is one clock and a handful of still drawings that
  only move, grow and fade: a spark climbing from the water, a flash, two
  rings of streaks opening one after the other and sinking as they go out,
  embers that hang behind, and the whole of it again, dim and flattened, on
  the lake.
*/
const C = SCENE_ART.chicago;
const TINTS = [C.fireGold, C.fireRose, C.fireSky, C.fireViolet, C.fireMint] as const;

export type Shell = { x: number; y: number; r: number; tint: number; at: number };

/* A steady scatter, so a shell looks the same on every draw. */
const rnd = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/* Streaks from the middle out: each a thin taper, bright at its outer end. */
function streaks(r: number, count: number, seed: number, from: number): string {
  let d = "";
  for (let i = 0; i < count; i++) {
    const a = ((i + (rnd(seed + i) - 0.5) * 0.5) / count) * Math.PI * 2;
    const out = r * (0.8 + 0.2 * rnd(seed + i + 50));
    const near = out * from;
    const half = Math.max(0.5, r * 0.013);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const p = (q: number, s: number) => `${(r + cos * q - sin * s).toFixed(1)} ${(r + sin * q + cos * s).toFixed(1)}`;
    d += `M${p(near, 0)}L${p(out - half * 2, half)}Q${p(out + half * 1.6, 0)} ${p(out - half * 2, -half)}Z`;
  }
  return d;
}

function dots(r: number, count: number, seed: number): { x: number; y: number; s: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const a = rnd(seed + i * 3) * Math.PI * 2;
    const q = r * (0.35 + 0.6 * Math.sqrt(rnd(seed + i * 3 + 1)));
    return { x: r + Math.cos(a) * q, y: r + Math.sin(a) * q, s: Math.max(0.6, r * (0.01 + 0.012 * rnd(seed + i * 3 + 2))) };
  });
}

/* The part of the clock spent climbing; the rest is the burst. */
const CLIMB = 0.24;

function Burst({ p, r, seed, tint, second }: { p: SharedValue<number>; r: number; seed: number; tint: string; second: string }) {
  const outer = useMemo(() => streaks(r, 30, seed, 0.62), [r, seed]);
  const inner = useMemo(() => streaks(r, 18, seed + 200, 0.5), [r, seed]);
  const embers = useMemo(() => dots(r, 26, seed + 400), [r, seed]);
  const box = { position: "absolute" as const, left: 0, top: 0, width: r * 2, height: r * 2 };
  const a = useAnimatedStyle(() => {
    const q = Math.max(0, (p.value - CLIMB) / (1 - CLIMB));
    const open = 1 - Math.pow(1 - Math.min(1, q * 1.5), 4);
    return { opacity: q <= 0 ? 0 : Math.max(0, 1 - Math.pow(q * 1.25, 2.2)), transform: [{ translateY: r * 0.42 * q * q }, { scale: 0.05 + 0.95 * open }] };
  });
  const b = useAnimatedStyle(() => {
    const q = Math.max(0, (p.value - CLIMB - 0.05) / (1 - CLIMB));
    const open = 1 - Math.pow(1 - Math.min(1, q * 1.5), 4);
    return { opacity: q <= 0 ? 0 : Math.max(0, 1 - Math.pow(q * 1.35, 2.2)), transform: [{ translateY: r * 0.36 * q * q }, { scale: 0.05 + 0.55 * open }] };
  });
  const e = useAnimatedStyle(() => {
    const q = Math.max(0, (p.value - CLIMB) / (1 - CLIMB));
    const open = 1 - Math.pow(1 - Math.min(1, q * 1.2), 3);
    /* The embers glitter as they sink. */
    const glitter = 0.65 + 0.35 * Math.sin(q * 60);
    return { opacity: q < 0.18 ? 0 : Math.min(1, (q - 0.18) * 5) * Math.max(0, 1 - q * q) * glitter, transform: [{ translateY: r * 0.62 * q * q }, { scale: 0.1 + 0.95 * open }] };
  });
  const f = useAnimatedStyle(() => {
    const q = Math.max(0, (p.value - CLIMB) / (1 - CLIMB));
    return { opacity: q <= 0 ? 0 : Math.max(0, 1 - q * 4) * 0.9, transform: [{ scale: 0.4 + q * 2.4 }] };
  });
  const id = `fw-${seed}`;
  return (
    <>
      <Animated.View style={[box, f]}>
        <Svg width={r * 2} height={r * 2}>
          <Defs>
            <RadialGradient id={id} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={C.white} stopOpacity={0.95} />
              <Stop offset="0.25" stopColor={tint} stopOpacity={0.5} />
              <Stop offset="1" stopColor={tint} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[box, a]}>
        <Svg width={r * 2} height={r * 2}>
          <Path d={outer} fill={tint} />
        </Svg>
      </Animated.View>
      <Animated.View style={[box, b]}>
        <Svg width={r * 2} height={r * 2}>
          <Path d={inner} fill={second} />
        </Svg>
      </Animated.View>
      <Animated.View style={[box, e]}>
        <Svg width={r * 2} height={r * 2}>
          {embers.map((d, i) => (
            <Circle key={i} cx={d.x} cy={d.y} r={d.s} fill={i % 3 ? tint : C.mote} />
          ))}
        </Svg>
      </Animated.View>
    </>
  );
}

function One({ shell, k, w, h, line, every, still }: { shell: Shell; k: number; w: number; h: number; line: number; every: number | null; still: boolean }) {
  const p = useSharedValue(still ? 0.52 : 0);
  const { at } = shell;
  useEffect(() => {
    if (still) return;
    const run = withTiming(1, { duration: 2900, easing: Easing.linear });
    /* In a loop each shell waits out the rest of the round, dark. */
    p.value = withDelay(at, every ? withRepeat(withTiming(every / 2900, { duration: every, easing: Easing.linear }), -1, false) : run);
    return () => cancelAnimation(p);
  }, [at, every, p, still]);
  const x = shell.x * w;
  const y = shell.y * h;
  const r = shell.r * w;
  const tint = TINTS[shell.tint % TINTS.length];
  const second = TINTS[(shell.tint + 2) % TINTS.length];
  const climb = useAnimatedStyle(() => {
    const q = Math.min(1, p.value / CLIMB);
    const up = 1 - Math.pow(1 - q, 2);
    return { opacity: p.value <= 0 || p.value > CLIMB ? 0 : 0.95 - 0.5 * q, transform: [{ translateY: line - (line - y) * up }, { scaleY: 1.2 - 0.9 * q }] };
  });
  return (
    <View testID="chicago-firework" pointerEvents="none">
      {still ? null : (
        <Animated.View style={[{ position: "absolute", left: x - 1, top: 0, width: 2, height: 26, borderRadius: 1, backgroundColor: C.mote }, climb]} />
      )}
      <View style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2 }}>
        <Burst p={p} r={r} seed={k * 17 + 3} tint={tint} second={second} />
      </View>
      {/* On the water: the same burst, turned over, flattened and dim. */}
      <View style={{ position: "absolute", left: x - r, top: line + (line - y) * 0.34 - r, width: r * 2, height: r * 2, opacity: 0.26, transform: [{ scaleY: -0.4 }, { scaleX: 0.85 }] }}>
        <Burst p={p} r={r} seed={k * 17 + 3} tint={tint} second={second} />
      </View>
    </View>
  );
}

/* `every`: the length of a round in ms, for a show that goes on; without it each shell goes up once. `line` is where sky meets water. */
export function Fireworks({ w, h, line, shells, every = null, still = false }: { w: number; h: number; line: number; shells: readonly Shell[]; every?: number | null; still?: boolean }) {
  return (
    <>
      {shells.map((s, k) => (
        <One key={k} shell={s} k={k} w={w} h={h} line={line} every={every} still={still} />
      ))}
    </>
  );
}
