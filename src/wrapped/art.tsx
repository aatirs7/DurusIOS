/* eslint-disable no-restricted-syntax -- painted illustration: the sky, seed and flower colours are artwork, not UI tokens. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { Flower } from "@/onboarding/Garden";
import { BLOOMS } from "@/onboarding/Quiet";

import { DAYS, type PageKey } from "./figures";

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

/* Every page has an hour of its own (owner, 31 Dec: the background was repetitive): these three are between the others. */
const MORE: Partial<Record<PageKey, [Hour, Hour]>> = {
  ayahs: [{ top: "#74B4E4", mid: "#C3E1EE", low: "#F7E9B4", ...DARK_INK }, { top: "#0E2C4C", mid: "#2A5068", low: "#6E6A48", ...PALE_INK }],
  heart: [{ top: "#D79AB4", mid: "#EDC2BC", low: "#F7DCBC", ...DARK_INK }, { top: "#2C163F", mid: "#583054", low: "#80505C", ...PALE_INK }],
  wish: [{ top: "#0B1C38", mid: "#123A4C", low: "#1F5C56", ...PALE_INK }, { top: "#050F1C", mid: "#0A2230", low: "#133B3A", ...PALE_INK }],
};
const AT: Record<PageKey, number> = { open: 0, days: 1, early: 2, time: 3, ayahs: 3, surah: 4, words: 5, heart: 5, good: 5, flower: 6, wish: 7, end: 8 };
export const hourOf = (k: PageKey, dark: boolean): Hour => MORE[k]?.[dark ? 1 : 0] ?? (dark ? NIGHT : DAY)[AT[k]];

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

/* The sun coming up on the last page, until it stands behind the bouquet. Not behind words: pale ones vanish in it. */
export function Sunrise({ w, h, still }: { w: number; h: number; still: boolean }) {
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) g.value = withDelay(500, withTiming(1, { duration: 3200, easing: Easing.out(Easing.cubic) }));
  }, [still, g]);
  const up = h * 0.32;
  const st = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ translateY: (1 - g.value) * up }] }));
  const d = w * 1.5;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: (w - d) / 2, bottom: h * 0.52 - d / 2, width: d, height: d }, st]}>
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

/* ---------- Flower fireworks, on the first page ---------- */

/* Where each opens, how large (of the width), its colours, and when it goes up. All above the words. */
const SHELLS: { x: number; y: number; r: number; petal: string; heart: string; at: number }[] = [
  { x: 0.5, y: 0.188, r: 0.232, petal: "#F4C7D0", heart: "#FBF7EE", at: 500 },
  { x: 0.2, y: 0.150, r: 0.163, petal: "#F5CF7A", heart: "#F4C7D0", at: 1500 },
  { x: 0.8, y: 0.163, r: 0.181, petal: "#C9B8EE", heart: "#F5CF7A", at: 2200 },
  { x: 0.36, y: 0.212, r: 0.146, petal: "#FBF7EE", heart: "#C9B8EE", at: 3300 },
  { x: 0.68, y: 0.225, r: 0.155, petal: "#F4C7D0", heart: "#F5CF7A", at: 3900 },
  { x: 0.5, y: 0.150, r: 0.258, petal: "#FBF7EE", heart: "#F4C7D0", at: 5200 },
  { x: 0.18, y: 0.219, r: 0.146, petal: "#C9B8EE", heart: "#FBF7EE", at: 5900 },
  { x: 0.83, y: 0.212, r: 0.146, petal: "#F5CF7A", heart: "#FBF7EE", at: 6300 },
];
const SHELL_MS = 3400;
/* The part of a shell's time spent climbing out of the garden. */
const RISE = 0.2;

function FlowerShell({ shell, k, w, h, still }: { shell: (typeof SHELLS)[number]; k: number; w: number; h: number; still: boolean }) {
  /* Without motion the first three are simply open. */
  const p = useSharedValue(still ? 0.5 : 0);
  useEffect(() => {
    if (!still) p.value = withDelay(shell.at, withTiming(1, { duration: SHELL_MS, easing: Easing.linear }));
  }, [still, shell.at, p]);
  const x = shell.x * w;
  const y = shell.y * h;
  const r = shell.r * w;
  const from = h * 0.82;
  const climb = useAnimatedStyle(() => {
    const q = Math.min(1, p.value / RISE);
    const up = 1 - Math.pow(1 - q, 2);
    return { opacity: p.value <= 0 || p.value >= RISE ? 0 : 1 - 0.4 * q, transform: [{ translateY: from - (from - y) * up }] };
  });
  /* Two rings of flowers fly out, slow, hang, and sink as they go out. */
  const ring = (late: number, size: number, turn: number) => () => {
    "worklet";
    const q = Math.max(0, (p.value - RISE - late) / (1 - RISE));
    const open = 1 - Math.pow(1 - Math.min(1, q * 1.7), 4);
    return { opacity: q <= 0 ? 0 : Math.max(0, 1 - Math.pow(q * 1.1, 4)), transform: [{ translateY: r * 0.28 * q * q }, { rotate: `${turn * open}deg` }, { scale: 0.04 + size * open }] };
  };
  const outer = useAnimatedStyle(ring(0, 0.96, 26));
  const inner = useAnimatedStyle(ring(0.05, 0.6, -34));
  const flash = useAnimatedStyle(() => {
    const q = Math.max(0, (p.value - RISE) / (1 - RISE));
    return { opacity: q <= 0 ? 0 : Math.max(0, 1 - q * 3) * 0.85, transform: [{ scale: 0.3 + q * 2 }] };
  });
  const box = { position: "absolute" as const, left: x - r, top: y - r, width: r * 2, height: r * 2 };
  const view = `${-r} ${-r} ${r * 2} ${r * 2}`;
  const id = `wff${k}`;
  return (
    <>
      <Animated.View style={[{ position: "absolute", left: x - 7, top: -7, width: 14, height: 14 }, climb]}>
        <Svg width={14} height={14}>
          <Flower x={7} y={7} r={6.5} petal={shell.petal} edge={shell.petal} />
        </Svg>
      </Animated.View>
      <Animated.View style={[box, flash]}>
        <Svg width={r * 2} height={r * 2}>
          <Defs>
            <RadialGradient id={id} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFF6D8" stopOpacity={0.95} />
              <Stop offset="0.3" stopColor={shell.petal} stopOpacity={0.45} />
              <Stop offset="1" stopColor={shell.petal} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[box, outer]}>
        <Svg width={r * 2} height={r * 2} viewBox={view}>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            const d = r * (i % 2 ? 0.86 : 0.74);
            return (
              <G key={i}>
                {/* The trail behind each flower: petals let go on the way out. */}
                <Path d={`M${Math.cos(a) * r * 0.4} ${Math.sin(a) * r * 0.4}L${Math.cos(a) * d * 0.82} ${Math.sin(a) * d * 0.82}`} stroke={shell.heart} strokeWidth={r * 0.016} strokeLinecap="round" strokeDasharray={`${r * 0.012} ${r * 0.06}`} opacity={0.8} />
                <Flower x={Math.cos(a) * d} y={Math.sin(a) * d} r={r * (i % 2 ? 0.115 : 0.14)} rot={i * 41} petal={i % 3 === 2 ? shell.heart : shell.petal} edge={i % 3 === 2 ? shell.heart : shell.petal} />
              </G>
            );
          })}
        </Svg>
      </Animated.View>
      <Animated.View style={[box, inner]}>
        <Svg width={r * 2} height={r * 2} viewBox={view}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2 + 0.2;
            return <Flower key={i} x={Math.cos(a) * r * 0.7} y={Math.sin(a) * r * 0.7} r={r * 0.17} rot={i * 29} petal={shell.heart} edge={shell.heart} />;
          })}
          <Flower x={0} y={0} r={r * 0.3} rot={12} petal={shell.petal} edge={shell.petal} />
        </Svg>
      </Animated.View>
    </>
  );
}

/* Fireworks that open as flowers over the garden (owner, 28 Dec). Each goes up once. */
export function FlowerFireworks({ w, h, still, more = [] }: { w: number; h: number; still: boolean; /* Sent up by a touch, where it was. */ more?: { id: number; x: number; y: number }[] }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="flower-fireworks">
      {(still ? SHELLS.slice(0, 3) : SHELLS).map((s, k) => (
        <FlowerShell key={k} shell={s} k={k} w={w} h={h} still={still} />
      ))}
      {still ? null : more.map((m) => <FlowerShell key={m.id} shell={{ ...SHELLS[m.id % SHELLS.length], x: m.x, y: m.y, r: 0.2, at: 0 }} k={100 + (m.id % 997)} w={w} h={h} still={false} />)}
    </View>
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

/* ---------- The picture to share: the sunrise, and the bouquet over open hills ---------- */

/* Svg nodes, not views: it is drawn inside the picture's own Svg. `children` is the bouquet, in its box 300 by 330. */
export function ShareArt({ w, h, low = false, children }: { w: number; h: number; /* Smaller and lower, under the lines of numbers. */ low?: boolean; children: ReactNode }) {
  const hour = DAY[DAY.length - 1];
  const s = (h * (low ? 0.475 : 0.52)) / 330;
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
      <Circle cx={w / 2} cy={h * 0.68} r={w * 0.72} fill="url(#wsharesun)" />
      <Path d={`M0 ${h * 0.87}C${w * 0.25} ${h * 0.82} ${w * 0.45} ${h * 0.9} ${w * 0.68} ${h * 0.86}S${w * 0.92} ${h * 0.84} ${w} ${h * 0.86}V${h}H0Z`} fill="#DDD09A" />
      <Path d={`M0 ${h * 0.94}C${w * 0.3} ${h * 0.9} ${w * 0.6} ${h * 0.96} ${w} ${h * 0.91}V${h}H0Z`} fill="#BFCB8C" />
      <G transform={`translate(${w / 2 - 150 * s} ${h * (low ? 0.5 : 0.455)}) scale(${s})`}>{children}</G>
    </>
  );
}

export { BLOOMS };
export const CREAM = "#FBF7EE";
export const CREAM_INK = "#1D2049";
