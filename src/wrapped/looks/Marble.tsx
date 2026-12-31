/* eslint-disable no-restricted-syntax -- artwork: the paint's own colors, not UI tokens. */
import { memo, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { chance, seedOf, smooth, usePages, type ArtProps, type Look, type Touch } from "./kit";
import type { PageId } from "./tale";

/*
  Marbled paint: ink dropped on water, each drop pushing the last ones aside,
  then combed. It is worked out the way the real thing happens, so no two
  pages are alike. The next page opens as a drop in the one before.
*/
const INKS: Record<PageId, [string, ...string[]]> = {
  open: ["#fbf0dc", "#e4572e", "#17355b", "#f3a712", "#669bbc", "#fbf0dc"],
  surah: ["#f3f4e4", "#0f6e62", "#12344a", "#8fc9a8", "#e7b75f", "#f3f4e4"],
  time: ["#fdf0e6", "#a4243b", "#f08a6b", "#273e6b", "#f4c95d", "#fdf0e6"],
  heart: ["#fff1ec", "#d1495b", "#7d1d3f", "#f4a7a0", "#edae49", "#fff1ec"],
  saved: ["#fbf3dd", "#b86f1d", "#5c3a21", "#e9c46a", "#3d7068", "#fbf3dd"],
  words: ["#eef6f6", "#1c6ea4", "#123a5e", "#7cc6d6", "#f2b880", "#eef6f6"],
  next: ["#fbf0f4", "#7b3e9b", "#2f2a69", "#f08cae", "#f5bd57", "#fbf0f4"],
  share: ["#fbf0dc", "#c73e5b", "#263f73", "#f3a712", "#4f9d92", "#fbf0dc"],
};
const SITES = 34;
const POINTS = 56;

function paint(page: PageId, w: number, h: number): { d: string; c: string }[] {
  const R = chance(seedOf(page));
  const inks = INKS[page];
  const drops: { p: [number, number][]; c: string }[] = [];
  const drop = (cx: number, cy: number, r: number, c: string) => {
    for (const q of drops) for (const v of q.p) push(v, cx, cy, r);
    drops.push({ c, p: Array.from({ length: POINTS }, (_, k) => [cx + Math.cos((k / POINTS) * Math.PI * 2) * r, cy + Math.sin((k / POINTS) * Math.PI * 2) * r]) });
  };
  /* Dropped all over, a few colors into the same place each time, so every stone has its rings. */
  for (let i = 0; i < SITES; i++) {
    const [cx, cy] = [w * (R() * 1.3 - 0.15), h * (R() * 1.2 - 0.1)];
    const n = 2 + Math.floor(R() * 3);
    const first = Math.floor(R() * 5);
    for (let j = 0; j < n; j++) drop(cx + (R() - 0.5) * 8, cy + (R() - 0.5) * 8, w * (0.05 + R() * 0.055), inks[1 + ((first + j * 2) % 5)]);
  }
  /* Drawn through with a comb, then a slow swirl. */
  for (const q of drops) {
    for (const v of q.p) {
      v[0] += Math.sin(v[1] / (h * 0.05) + 1) * w * 0.04;
      v[1] += Math.sin(v[0] / (w * 0.13) + 2) * h * 0.022;
      v[0] += Math.sin(v[1] / (h * 0.19)) * w * 0.09;
    }
  }
  /* Last, one large clear drop in the middle for the words: the rest closes up around it. */
  for (const q of drops) for (const v of q.p) pushOval(v, w / 2, h * 0.49, w * 0.41, h * 0.265);
  return drops.map((q) => ({ d: smooth(q.p), c: q.c }));
}
function push(v: [number, number], cx: number, cy: number, r: number) {
  const [x, y] = [v[0] - cx, v[1] - cy];
  const k = Math.sqrt(1 + (r * r) / Math.max(1, x * x + y * y));
  v[0] = cx + x * k;
  v[1] = cy + y * k;
}
function pushOval(v: [number, number], cx: number, cy: number, a: number, b: number) {
  const [x, y] = [(v[0] - cx) / a, (v[1] - cy) / b];
  const d = Math.max(0.0001, x * x + y * y);
  const k = Math.sqrt(1 + Math.exp(-d * 0.45) / d);
  v[0] = cx + x * k * a;
  v[1] = cy + y * k * b;
}

function Painted({ page, w, h, id }: { page: PageId; w: number; h: number; id: string }) {
  const drops = useMemo(() => paint(page, w, h), [page, w, h]);
  return (
    <G>
      <Defs>
        <RadialGradient id={id} cx="28%" cy="18%" r="95%">
          <Stop offset="0" stopColor="#ffffff" stopOpacity={0.2} />
          <Stop offset="0.5" stopColor="#ffffff" stopOpacity={0} />
          <Stop offset="1" stopColor="#1a1030" stopOpacity={0.22} />
        </RadialGradient>
      </Defs>
      <Rect x={-w} y={-h} width={w * 3} height={h * 3} fill={INKS[page][0]} />
      {drops.map((q, k) => (
        <Path key={k} d={q.d} fill={q.c} stroke={INKS[page][0]} strokeOpacity={0.55} strokeWidth={0.8} />
      ))}
      <Rect width={w} height={h} fill={`url(#${id})`} />
      <Defs>
        <LinearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={INKS[page][0]} stopOpacity={0.92} />
          <Stop offset="0.55" stopColor={INKS[page][0]} stopOpacity={0.8} />
          <Stop offset="1" stopColor={INKS[page][0]} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h * 0.17} fill={`url(#${id}-top)`} />
    </G>
  );
}
const Sheet = memo(function Sheet(p: { page: PageId; w: number; h: number; id: string }) {
  return (
    <Svg width={p.w} height={p.h}>
      <Painted {...p} />
    </Svg>
  );
});

/* The page, seen through a drop that opens from where the finger last was. */
function Opening({ page, w, h, first, still, id, touch }: { page: PageId; w: number; h: number; first: boolean; still: boolean; id: string; touch: Touch }) {
  const D = Math.ceil(Math.hypot(w, h) * 2.05);
  const k = useSharedValue(first || still ? 1 : 0.001);
  useEffect(() => {
    k.value = withTiming(1, { duration: 1250, easing: Easing.inOut(Easing.cubic) });
  }, [k]);
  const at = useMemo(() => ({ x: Math.max(0, Math.min(w, touch.x.value || w / 2)), y: Math.max(0, Math.min(h, touch.y.value || h / 2)) }), [touch, w, h]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ scale: 1 / k.value }] }));
  const drift = useAnimatedStyle(() => ({ transform: [{ scale: 1.08 }, { translateX: Math.max(-12, Math.min(12, touch.dx.value * 0.1)) }, { translateY: Math.max(-14, Math.min(14, touch.dy.value * 0.1)) }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: at.x - D / 2, top: at.y - D / 2, width: D, height: D, borderRadius: D / 2, overflow: "hidden" }, ring]}>
      <Animated.View style={[{ width: D, height: D }, back]}>
        <Animated.View style={[{ position: "absolute", left: D / 2 - at.x, top: D / 2 - at.y, width: w, height: h }, drift]}>
          <Sheet page={page} w={w} h={h} id={id} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

function Art({ page, turn, w, h, still, touch }: ArtProps) {
  const pages = usePages(page, turn, 1350);
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: INKS[page][0] }]}>
      {pages.map((x) => (
        <Opening key={x.turn} page={x.page} w={w} h={h} first={x.first} still={still} id={`marble-${x.turn}`} touch={touch} />
      ))}
    </View>
  );
}

export const marble: Look = {
  Art,
  still: (page, w, h) => <Painted page={page} w={w} h={h} id="marble-still" />,
  tone: () => ({ ink: "#1d2440", on: "#fbf0dc" }),
  bar: "#1d2440",
  ground: INKS.share[0],
  side: 62,
  size: 0.92,
  wait: 700,
};
