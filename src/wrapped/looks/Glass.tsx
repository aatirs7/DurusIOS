/* eslint-disable no-restricted-syntax -- artwork: the glass's own colors, not UI tokens. */
import { memo, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { chance, seedOf, useFlow, usePages, type ArtProps, type Look, type Touch } from "./kit";
import type { PageId } from "./tale";

/*
  Colored glass: a window of eight-pointed stars, leaded, with an arch of
  clear glass for the words. Sun moves across it, and follows a finger. Each
  page's panes light up from the arch outwards.
*/
const PANES: Record<PageId, string[]> = {
  open: ["#e63946", "#f4a261", "#2a6fb0", "#ffd166", "#7b2d8b"],
  surah: ["#0b8a6a", "#2ec4b6", "#1d5fa8", "#f6d365", "#0a5c7a"],
  time: ["#d62839", "#ff8c42", "#ffcf56", "#a4133c", "#5f3dc4"],
  heart: ["#c9184a", "#ff758f", "#7a1fa2", "#ffb3c1", "#ff8c61"],
  saved: ["#e09f3e", "#9e2a2b", "#ffd97d", "#54733f", "#c8553d"],
  words: ["#1971c2", "#22b8cf", "#4c5fd5", "#96f2d7", "#f7c948"],
  next: ["#7048e8", "#e64980", "#228be6", "#ffd43b", "#b04ad8"],
  share: ["#e63946", "#ffb703", "#1f9e89", "#3a6fd8", "#b5179e"],
};
const LEAD = "#20151f";
const RINGS = 5;

const poly = (p: [number, number][]) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
/* The window: every pane's outline, gathered by how far out it is and its color. */
function window8(page: PageId, w: number, h: number): string[][] {
  const R = chance(seedOf(page));
  const a = w / 6;
  const out = Array.from({ length: RINGS }, () => Array.from({ length: 5 }, () => ""));
  const far = Math.hypot(w / 2, h / 2);
  const put = (p: [number, number][], c: number) => {
    const x = p.reduce((n, v) => n + v[0], 0) / p.length - w / 2;
    const y = p.reduce((n, v) => n + v[1], 0) / p.length - h / 2;
    const ring = Math.min(RINGS - 1, Math.floor((Math.hypot(x, y) / far) * RINGS));
    out[ring][(c + (R() < 0.12 ? 1 : 0)) % 5] += poly(p);
  };
  const rows = Math.ceil(h / (2 * a)) + 1;
  const inner = (a * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8);
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < 3; i++) {
      const cx = a + i * 2 * a;
      const cy = h / 2 + (j - rows / 2) * 2 * a;
      const at = (r: number, t: number): [number, number] => [cx + Math.cos(t) * r, cy + Math.sin(t) * r];
      /* The cross between four stars, a quarter in each corner of the cell. */
      for (let q = 0; q < 4; q++) {
        const t = (q * Math.PI) / 2;
        put([at(a, t), at(a * Math.SQRT2, t + Math.PI / 4), at(a, t + Math.PI / 2), at(inner, t + (3 * Math.PI) / 8), at(a, t + Math.PI / 4), at(inner, t + Math.PI / 8)], 2 + ((i + j) % 2) * 2);
      }
      /* The star: eight kites round an eight-sided heart. */
      const core = a * 0.42;
      for (let k = 0; k < 8; k++) {
        const t = (k * Math.PI) / 4;
        put([at(a, t), at(inner, t + Math.PI / 8), at(core, t + Math.PI / 8), at(core, t - Math.PI / 8), at(inner, t - Math.PI / 8)], k % 2);
      }
      put(Array.from({ length: 8 }, (_, k) => at(core, (k * Math.PI) / 4 + Math.PI / 8)), 3);
    }
  }
  return out;
}
/* A pointed arch, the clear glass in the middle. */
function arch(w: number, h: number, more = 0): string {
  const [l, r, b, s] = [w * 0.12 - more, w * 0.88 + more, h * 0.78 + more, h * 0.36];
  const top = h * 0.155 - more * 1.3;
  return `M${l} ${b}V${s}C${l} ${h * 0.26 - more} ${w * 0.36} ${h * 0.215 - more} ${w / 2} ${top}C${w * 0.64} ${h * 0.215 - more} ${r} ${h * 0.26 - more} ${r} ${s}V${b}Z`;
}

function Ring({ page, k, w, h }: { page: PageId; k: number; w: number; h: number }) {
  const d = useMemo(() => window8(page, w, h)[k], [page, w, h, k]);
  return (
    <G>
      {d.map((x, c) => (x ? <Path key={c} d={x} fill={PANES[page][c]} stroke={LEAD} strokeWidth={2.6} strokeLinejoin="round" /> : null))}
      {/* A bevel: light caught just inside the lead. */}
      {d.map((x, c) => (x ? <Path key={`b${c}`} d={x} fill="none" stroke="#ffffff" strokeOpacity={0.16} strokeWidth={0.9} /> : null))}
    </G>
  );
}
const OneRing = memo(function OneRing(p: { page: PageId; k: number; w: number; h: number }) {
  return (
    <Svg width={p.w} height={p.h}>
      <Ring {...p} />
    </Svg>
  );
});
function Lit({ page, k, w, h, first, still }: { page: PageId; k: number; w: number; h: number; first: boolean; still: boolean }) {
  const o = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    o.value = withDelay(still ? 0 : k * 170 + (first ? 200 : 0), withTiming(1, { duration: 620, easing: Easing.out(Easing.quad) }));
  }, [o, k, first, still]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <OneRing page={page} k={k} w={w} h={h} />
    </Animated.View>
  );
}

const SUN = 128;
/* The sun behind the window: bright where it is, dim elsewhere. */
function Sun({ w, h, t, touch }: { w: number; h: number; t: SharedValue<number>; touch: Touch }) {
  const style = useAnimatedStyle(() => {
    const x = w * (0.5 + 0.46 * Math.sin(t.value * 0.23));
    const y = h * (0.42 + 0.4 * Math.cos(t.value * 0.17));
    const f = touch.force.value;
    return { transform: [{ translateX: x + (touch.x.value - x) * f - SUN / 2 }, { translateY: y + (touch.y.value - y) * f - SUN / 2 }, { scale: (w * 1.5) / SUN }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <Svg width={SUN} height={SUN}>
        <Defs>
          <RadialGradient id="glass-sun" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#fff6d6" stopOpacity={0.62} />
            <Stop offset="0.4" stopColor="#ffe9b0" stopOpacity={0.26} />
            <Stop offset="1" stopColor="#ffe9b0" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={SUN} height={SUN} fill="url(#glass-sun)" />
      </Svg>
    </Animated.View>
  );
}
function Dim({ w, h, id }: { w: number; h: number; id: string }) {
  return (
    <G>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={LEAD} stopOpacity={0.62} />
          <Stop offset="0.16" stopColor={LEAD} stopOpacity={0.14} />
          <Stop offset="0.8" stopColor={LEAD} stopOpacity={0.14} />
          <Stop offset="1" stopColor={LEAD} stopOpacity={0.5} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
    </G>
  );
}
function Clear({ w, h, id }: { w: number; h: number; id: string }) {
  return (
    <G>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fffaf0" />
          <Stop offset="1" stopColor="#fbe9cf" />
        </LinearGradient>
      </Defs>
      <Path d={arch(w, h, 9)} fill={LEAD} />
      <Path d={arch(w, h, 6)} fill="#d8a849" />
      <Path d={arch(w, h, 2)} fill={LEAD} />
      <Path d={arch(w, h)} fill={`url(#${id})`} />
    </G>
  );
}

const ALL = Array.from({ length: RINGS }, (_, k) => k);
function Art({ page, turn, w, h, still, touch }: ArtProps) {
  const pages = usePages(page, turn, 1600);
  const t = useFlow(turn, still);
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: LEAD }]}>
      {pages.map((x) => (
        <View key={x.turn} style={StyleSheet.absoluteFill}>
          {ALL.map((k) => (
            <Lit key={k} page={x.page} k={k} w={w} h={h} first={x.first} still={still} />
          ))}
        </View>
      ))}
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Dim w={w} h={h} id="glass-dim" />
      </Svg>
      <Sun w={w} h={h} t={t} touch={touch} />
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Clear w={w} h={h} id="glass-clear" />
      </Svg>
    </View>
  );
}
export const glass: Look = {
  Art,
  still: (page, w, h) => (
    <G>
      <Rect width={w} height={h} fill={LEAD} />
      {ALL.map((k) => (
        <Ring key={k} page={page} k={k} w={w} h={h} />
      ))}
      <Dim w={w} h={h} id="glass-still-dim" />
      <Clear w={w} h={h} id="glass-still-clear" />
    </G>
  ),
  tone: () => ({ ink: "#2b1a2e", on: "#fff6e6" }),
  bar: "#ffffff",
  ground: LEAD,
  side: 66,
  size: 0.88,
  wait: 500,
};
