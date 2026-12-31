import { createElement, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";

import type { PageId } from "./tale";

/* A finger on the page: where, and how far it has lately pulled. The pictures answer to it. */
export type Touch = { x: SharedValue<number>; y: SharedValue<number>; dx: SharedValue<number>; dy: SharedValue<number>; force: SharedValue<number> };
export type ArtProps = { page: PageId; /* Counts up with every page turned. */ turn: number; w: number; h: number; still: boolean; touch: Touch };
export type Tone = { ink: string; on: string };
export type Look = {
  Art: ComponentType<ArtProps>;
  tone: (page: PageId) => Tone;
  /* The same picture standing still, as Svg nodes: for the one that is shared. */
  still: (page: PageId, w: number, h: number) => ReactNode;
  /* The bars and the way out. */
  bar: string;
  ground: string;
  /* How much is kept free at the sides, and how large the words are. */
  side: number;
  size: number;
  /* How long the picture takes to make room for them, ms. */
  wait: number;
};

export type Shown = { page: PageId; turn: number; first: boolean };
/* The page now, over the one it replaces until it has covered it. */
export function usePages(page: PageId, turn: number, ms: number): Shown[] {
  const [shown, setShown] = useState<Shown[]>([{ page, turn, first: true }]);
  const last = useRef(turn);
  useEffect(() => {
    if (last.current === turn) return;
    last.current = turn;
    setShown((x) => [x[x.length - 1], { page, turn, first: false }]);
    const id = setTimeout(() => setShown((x) => x.slice(-1)), ms);
    return () => clearTimeout(id);
  }, [page, turn, ms]);
  return shown;
}
/* Time for the picture to move by, quicker for a moment as a page turns. */
export function useFlow(turn: number, still: boolean): SharedValue<number> {
  const t = useSharedValue(0);
  const stir = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    stir.value = 5;
    stir.value = withTiming(1, { duration: 1600 });
  }, [turn, stir, still]);
  useFrameCallback((f) => {
    t.value += Math.min(50, f.timeSincePreviousFrame ?? 16) * 0.001 * stir.value;
  }, !still);
  return t;
}
/* A whole picture fading in over the last one. */
export function Veil({ first, ms, color, children }: { first: boolean; ms: number; color: string; children: ReactNode }) {
  const o = useSharedValue(first ? 1 : 0);
  useEffect(() => {
    o.value = withTiming(1, { duration: ms });
  }, [o, ms]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return createElement(Animated.View, { style: [StyleSheet.absoluteFill, { backgroundColor: color }, style] }, children);
}
/* A page's own number, no two alike. */
export const seedOf = (page: PageId) => [...page].reduce((n, c) => (n * 131 + c.charCodeAt(0)) % 2147480000, 7);
/* A small repeatable chance, so a page looks the same each time it is drawn. */
export function chance(seed: number) {
  let s = seed % 2147483647 || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export function between(palette: readonly string[], x: number): string {
  const at = Math.max(0, Math.min(0.9999, x)) * (palette.length - 1);
  const i = Math.floor(at);
  const a = rgb(palette[i]);
  const b = rgb(palette[i + 1]);
  return `rgb(${a.map((v, j) => Math.round(mix(v, b[j], at - i))).join(",")})`;
}
/* A closed smooth line through points, middle to middle. */
export function smooth(p: readonly (readonly [number, number])[]): string {
  const n = p.length;
  const mid = (i: number) => `${((p[i][0] + p[(i + 1) % n][0]) / 2).toFixed(1)} ${((p[i][1] + p[(i + 1) % n][1]) / 2).toFixed(1)}`;
  let d = `M${mid(n - 1)}`;
  for (let i = 0; i < n; i++) d += `Q${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${mid(i)}`;
  return `${d}Z`;
}
