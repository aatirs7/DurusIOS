/* eslint-disable no-restricted-syntax -- painted illustration: the sky, seed and flower colours are artwork, not UI tokens. */
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { Flower } from "@/onboarding/Garden";
import { BLOOMS, STEMS } from "@/onboarding/Quiet";

import { DAYS } from "./figures";

/*
  The wrapped is one day: it opens in the dark before Fajr and ends at the
  first sunrise of the new year. The hours are the Flower theme's own skies;
  in Dark they are the same hours, darker.
*/
export type Hour = { top: string; mid: string; low: string; ink: string; soft: string; night: boolean };
const DARK_INK = { ink: "#16203A", soft: "#36405E", night: false };
const PALE_INK = { ink: "#FBF7EE", soft: "#E2DDF0", night: true };

const DAY: Hour[] = [
  { top: "#0E1030", mid: "#1D2049", low: "#3B3672", ...PALE_INK },
  { top: "#23255A", mid: "#4B4888", low: "#A87C9E", ...PALE_INK },
  { top: "#97A3D2", mid: "#C6C2E0", low: "#F1D2C2", ...DARK_INK },
  { top: "#7FA9E4", mid: "#B9D2F0", low: "#DCE8F2", ...DARK_INK },
  { top: "#F0D08E", mid: "#E4D7AC", low: "#A9C08A", ...DARK_INK },
  { top: "#E7A9A6", mid: "#CDA6C4", low: "#9A8CC4", ...DARK_INK },
  { top: "#4B4888", mid: "#33326B", low: "#1D2049", ...PALE_INK },
  { top: "#12143A", mid: "#1D2049", low: "#4B4888", ...PALE_INK },
  { top: "#9DB2E2", mid: "#F3CDB8", low: "#FFE2A8", ...DARK_INK },
];
const NIGHT: Hour[] = [
  { top: "#070818", mid: "#10122E", low: "#262250", ...PALE_INK },
  { top: "#121436", mid: "#2B2A5C", low: "#6B4A72", ...PALE_INK },
  { top: "#1E2450", mid: "#403C70", low: "#85596F", ...PALE_INK },
  { top: "#10294E", mid: "#22456F", low: "#476F95", ...PALE_INK },
  { top: "#2E2645", mid: "#64434F", low: "#96683F", ...PALE_INK },
  { top: "#2A1D45", mid: "#56335C", low: "#8A4B65", ...PALE_INK },
  { top: "#1B1B48", mid: "#15163A", low: "#0C0D26", ...PALE_INK },
  { top: "#080920", mid: "#12143A", low: "#2B2A5C", ...PALE_INK },
  { top: "#232C62", mid: "#74506F", low: "#C98658", ...PALE_INK },
];

/* The hour of page `i` of `n`: the first is always the night, the last always sunrise. */
export function hourAt(i: number, n: number, dark: boolean): Hour {
  const set = dark ? NIGHT : DAY;
  if (i >= n - 1) return set[set.length - 1];
  return set[Math.round((i * (set.length - 2)) / Math.max(1, n - 2))];
}

/* Only high in the sky, clear of the words. */
const STARS = Array.from({ length: 46 }, (_, k) => ({ x: (k * 0.618034) % 1, y: (((k * 7919) % 97) / 97) * 0.24, r: 0.6 + ((k * 7) % 5) * 0.28, o: 0.35 + ((k * 13) % 7) * 0.09 }));

export function SkyPage({ hour, i, at, w, h }: { hour: Hour; i: number; at: SharedValue<number>; w: number; h: number }) {
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(at.value - i)) }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>
      <SkyArt hour={hour} id={`w${i}`} w={w} h={h} />
    </Animated.View>
  );
}

function SkyArt({ hour, id, w, h }: { hour: Hour; id: string; w: number; h: number }) {
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={hour.top} />
          <Stop offset="0.6" stopColor={hour.mid} />
          <Stop offset="1" stopColor={hour.low} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
      {hour.night ? STARS.map((s, k) => <Circle key={k} cx={s.x * w} cy={s.y * h} r={s.r} fill="#FFF8E6" opacity={s.o} />) : null}
    </Svg>
  );
}

/* The sun coming up behind the flowers on the last page. */
export function Sunrise({ w, h, still }: { w: number; h: number; still: boolean }) {
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) g.value = withDelay(500, withTiming(1, { duration: 3200, easing: Easing.out(Easing.cubic) }));
  }, [still, g]);
  const up = h * 0.2;
  const st = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ translateY: (1 - g.value) * up }] }));
  const d = w * 1.5;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: (w - d) / 2, bottom: h * 0.25 - d / 2, width: d, height: d }, st]}>
      <Svg width={d} height={d}>
        <Defs>
          <RadialGradient id="wsun" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFF6D8" stopOpacity={1} />
            <Stop offset="0.2" stopColor="#FFE9AE" stopOpacity={0.95} />
            <Stop offset="0.26" stopColor="#FFDf98" stopOpacity={0.5} />
            <Stop offset="1" stopColor="#FFD58A" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={d / 2} cy={d / 2} r={d / 2} fill="url(#wsun)" />
      </Svg>
    </Animated.View>
  );
}

/* ---------- The year: 365 days, and the 16 of them Durus was here for ---------- */

/* 29 across, so the last 16 days stand together in the last row. */
const COLS = 29;
const ROWS = Math.ceil(365 / COLS);
const dot = (x: number, y: number, r: number) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;

/* Counts from 365 down to 16, quickly and then slower. */
export function useCountDown(still: boolean): number {
  const [n, setN] = useState(still ? DAYS : 365);
  useEffect(() => {
    if (still) return;
    const t0 = Date.now() + 900;
    const id = setInterval(() => {
      const t = Math.min(1, Math.max(0, (Date.now() - t0) / 2200));
      const e = 1 - Math.pow(1 - t, 3);
      setN(Math.round(365 - (365 - DAYS) * e));
      if (t >= 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [still]);
  return n;
}

export function YearDots({ n, w, ink, still }: { n: number; w: number; ink: string; still: boolean }) {
  const step = w / COLS;
  const spots = useMemo(() => Array.from({ length: 365 }, (_, k) => [(k % COLS) * step + step / 2, Math.floor(k / COLS) * step + step / 2]), [step]);
  const all = useMemo(() => spots.map(([x, y]) => dot(x, y, step * 0.17)).join(""), [spots, step]);
  const lit = spots.slice(365 - n).map(([x, y]) => dot(x, y, step * 0.24)).join("");
  const done = n <= DAYS;
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (done) g.value = withTiming(1, { duration: still ? 0 : 900, easing: Easing.out(Easing.cubic) });
  }, [done, still, g]);
  const bloom = useAnimatedStyle(() => ({ opacity: g.value }));
  const h = ROWS * step + step;
  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h}>
        <Path d={all} fill={ink} opacity={0.22} />
        <Path d={lit} fill={ink} opacity={0.9} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, bloom]}>
        <Svg width={w} height={h}>
          {spots.slice(365 - DAYS).map(([x, y], k) => (
            <Flower key={k} x={x} y={y} r={step * 0.8} rot={k * 23} petal={FLOWERS[k % FLOWERS.length]} edge={FLOWERS[k % FLOWERS.length]} />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}
const FLOWERS = ["#FBF7EE", "#F4C7D0", "#F5CF7A", "#C9B8EE"];

/* ---------- A sunflower whose seeds are the 604 pages of the mushaf ---------- */

export function Sunflower({ pages, size, still }: { pages: number[]; size: number; still: boolean }) {
  const r = size / 2;
  const [dim, lit] = useMemo(() => {
    const on = new Set(pages);
    const heart = r * 0.62;
    const a: string[] = [];
    const b: string[] = [];
    for (let p = 1; p <= 604; p++) {
      const d = heart * Math.sqrt(p / 604);
      const t = p * 2.39996;
      (on.has(p) ? b : a).push(dot(d * Math.cos(t), d * Math.sin(t), on.has(p) ? size * 0.0125 : size * 0.0085));
    }
    return [a.join(""), b.join("")];
  }, [pages, r, size]);
  const g = useSharedValue(still ? 1 : 0);
  const s = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    g.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) });
    s.value = withDelay(900, withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.cubic) }));
  }, [still, g, s]);
  const open = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ scale: 0.7 + g.value * 0.3 }] }));
  const seeds = useAnimatedStyle(() => ({ opacity: s.value }));
  const box = `${-r} ${-r} ${size} ${size}`;
  return (
    <Animated.View style={[{ width: size, height: size }, open]}>
      <Svg width={size} height={size} viewBox={box}>
        {[0, 1].map((ring) => (
          <G key={ring}>
            {Array.from({ length: 18 }, (_, k) => (
              <Ellipse key={k} cx={0} cy={-r * (ring ? 0.7 : 0.78)} rx={r * 0.115} ry={r * 0.21} fill={ring ? "#F5CF7A" : "#E9B04E"} transform={`rotate(${k * 20 + ring * 10})`} />
            ))}
          </G>
        ))}
        <Circle r={r * 0.66} fill="#5B3A22" />
        <Path d={dim} fill="#8A6038" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, seeds]}>
        <Svg width={size} height={size} viewBox={box}>
          <Path d={lit} fill="#FFE9A8" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/* ---------- The picture to share: the sunrise and the full garden, still ---------- */

/* Svg nodes, not views: it is drawn inside the picture's own Svg. */
export function ShareArt({ w, h, petal }: { w: number; h: number; petal: string }) {
  const hour = DAY[DAY.length - 1];
  return (
    <>
      <Defs>
        <LinearGradient id="wshare" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={hour.top} />
          <Stop offset="0.6" stopColor={hour.mid} />
          <Stop offset="1" stopColor={hour.low} />
        </LinearGradient>
        <RadialGradient id="wsharesun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFF6D8" stopOpacity={1} />
          <Stop offset="0.24" stopColor="#FFE9AE" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#FFD58A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={w} height={h} fill="url(#wshare)" />
      <Circle cx={w / 2} cy={h * 0.8} r={w * 0.7} fill="url(#wsharesun)" />
      {STEMS.map((s, k) => {
        const tall = s.tall * h * 0.6;
        const x = s.x * w;
        const y = h - tall;
        const r = s.r * (w / 390);
        return (
          <G key={k}>
            <Path d={`M${x} ${h} Q${x + (k % 2 ? 6 : -6)} ${h - tall / 2} ${x} ${y}`} stroke="#5E8B4A" strokeWidth={2} fill="none" />
            <Flower x={x} y={y} r={r} rot={s.rot} petal={k % 4 === 0 ? petal : s.color} edge={k % 4 === 0 ? petal : s.color} />
          </G>
        );
      })}
    </>
  );
}

export { BLOOMS };
export const CREAM = "#FBF7EE";
export const CREAM_INK = "#1D2049";
