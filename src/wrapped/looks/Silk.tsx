/* eslint-disable no-restricted-syntax -- artwork: the cloth's own colors, not UI tokens. */
import { memo, useMemo, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { between, chance, seedOf, useFlow, usePages, Veil, type ArtProps, type Look, type Touch } from "./kit";
import type { PageId } from "./tale";

/*
  Silk: long folds of cloth lying over one another, sliding slowly past each
  other so the light runs along them. A finger draws the cloth with it.
*/
const CLOTH: Record<PageId, [string, string, string]> = {
  open: ["#2b0a3d", "#a3246f", "#ffc2a6"],
  surah: ["#04302f", "#0c8a78", "#d5f7c9"],
  time: ["#3a0716", "#c22f3f", "#ffd0a1"],
  heart: ["#3b0a2c", "#c93b78", "#ffd3dc"],
  saved: ["#33190a", "#b9741f", "#ffedb5"],
  words: ["#071b45", "#2464bd", "#c4ecff"],
  next: ["#1c0d47", "#6a45c4", "#f1cdff"],
  share: ["#2b0a3d", "#c2406a", "#ffdfa8"],
};
const FOLDS = 8;
const WIDE = 1.7;

/* A fold: a band with a wavy upper edge, lit along the top and falling into shade. */
function fold(page: PageId, k: number, w: number, h: number) {
  const R = chance(seedOf(page) + k * 977);
  const W = w * WIDE;
  const y = h * (-0.06 + (k / FOLDS) * 1.02);
  const [a1, a2, p1, p2] = [h * (0.05 + R() * 0.05), h * (0.015 + R() * 0.02), R() * 6.3, R() * 6.3];
  const lean = (R() - 0.5) * h * 0.22;
  const edge = Array.from({ length: 41 }, (_, i) => {
    const x = i / 40;
    return [x * W, y + lean * (x - 0.5) + Math.sin(x * 5.2 + p1) * a1 + Math.sin(x * 11 + p2) * a2] as const;
  });
  let top = `M${edge[0][0].toFixed(1)} ${edge[0][1].toFixed(1)}`;
  for (let i = 1; i < edge.length - 1; i++) top += `Q${edge[i][0].toFixed(1)} ${edge[i][1].toFixed(1)} ${((edge[i][0] + edge[i + 1][0]) / 2).toFixed(1)} ${((edge[i][1] + edge[i + 1][1]) / 2).toFixed(1)}`;
  top += `L${W} ${edge[40][1].toFixed(1)}`;
  return { top, body: `${top}V${h * 1.2}H0Z`, shine: 0.74 + R() * 0.26 };
}

function Fold({ page, k, w, h, id }: { page: PageId; k: number; w: number; h: number; id: string }): ReactNode {
  const f = fold(page, k, w, h);
  const c = CLOTH[page];
  const y = h * (-0.06 + (k / FOLDS) * 1.02);
  return (
    <G>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={y - h * 0.08} x2={w * 0.16} y2={y + h * 0.27}>
          <Stop offset="0" stopColor={between(c, f.shine)} />
          <Stop offset="0.2" stopColor={between(c, 0.7)} />
          <Stop offset="0.52" stopColor={between(c, 0.48)} />
          <Stop offset="0.8" stopColor={between(c, 0.2)} />
          <Stop offset="1" stopColor={between(c, 0.42)} />
        </LinearGradient>
      </Defs>
      {/* What it shades of the fold behind. */}
      {[26, 15, 7].map((s) => (
        <Path key={s} d={f.top} stroke={c[0]} strokeOpacity={0.13} strokeWidth={s} fill="none" />
      ))}
      <Path d={f.body} fill={`url(#${id})`} />
      <Path d={f.top} stroke={c[2]} strokeOpacity={0.5} strokeWidth={1.2} fill="none" />
    </G>
  );
}

const One = memo(function One({ page, k, w, h, id }: { page: PageId; k: number; w: number; h: number; id: string }) {
  return (
    <Svg width={w * WIDE} height={h * 1.1}>
      <Fold page={page} k={k} w={w} h={h} id={id} />
    </Svg>
  );
});

function Sliding({ page, k, w, h, id, t, touch }: { page: PageId; k: number; w: number; h: number; id: string; t: SharedValue<number>; touch: Touch }) {
  const style = useAnimatedStyle(() => {
    const room = (w * (WIDE - 1)) / 2;
    const near = 0.4 + (k / FOLDS) * 0.6;
    const x = Math.sin(t.value * (0.16 + (k % 3) * 0.05) + k * 1.3) * room * 0.72 + touch.dx.value * 0.2 * near;
    return { transform: [{ translateX: -room + Math.max(-room, Math.min(room, x)) }, { translateY: Math.cos(t.value * 0.21 + k * 0.9) * h * 0.014 + Math.max(-20, Math.min(20, touch.dy.value * 0.14)) * near }] };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <One page={page} k={k} w={w} h={h} id={id} />
    </Animated.View>
  );
}

function Art({ page, turn, w, h, still, touch }: ArtProps) {
  const pages = usePages(page, turn, 1000);
  const t = useFlow(turn, still);
  const ks = useMemo(() => Array.from({ length: FOLDS }, (_, k) => k), []);
  return (
    <View style={StyleSheet.absoluteFill}>
      {pages.map((x) => (
        <Veil key={x.turn} first={x.first || still} ms={900} color={CLOTH[x.page][0]}>
          {ks.map((k) => (
            <Sliding key={k} page={x.page} k={k} w={w} h={h} id={`silk-${x.turn}-${k}`} t={t} touch={touch} />
          ))}
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <Shade page={x.page} w={w} h={h} id={`silk-shade-${x.turn}`} />
          </Svg>
        </Veil>
      ))}
    </View>
  );
}
/* Quiet behind the words, bright at the top and the foot. */
function Shade({ page, w, h, id }: { page: PageId; w: number; h: number; id: string }) {
  const c = CLOTH[page][0];
  return (
    <G>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c} stopOpacity={0.4} />
          <Stop offset="0.14" stopColor={c} stopOpacity={0.12} />
          <Stop offset="0.34" stopColor={c} stopOpacity={0.55} />
          <Stop offset="0.66" stopColor={c} stopOpacity={0.55} />
          <Stop offset="0.86" stopColor={c} stopOpacity={0.05} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
    </G>
  );
}
function still(page: PageId, w: number, h: number) {
  return (
    <G>
      <Rect width={w} height={h} fill={CLOTH[page][0]} />
      {Array.from({ length: FOLDS }, (_, k) => (
        <Fold key={k} page={page} k={k} w={w} h={h} id={`silk-still-${k}`} />
      ))}
      <Shade page={page} w={w} h={h} id="silk-still-shade" />
    </G>
  );
}

export const silk: Look = { Art, still, tone: (p) => ({ ink: "#ffffff", on: CLOTH[p][0] }), bar: "#ffffff", ground: CLOTH.share[0], side: 30, size: 1.08, wait: 420 };
