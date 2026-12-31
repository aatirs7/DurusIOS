/* eslint-disable no-restricted-syntax -- artwork: the light's own colours, not UI tokens. */
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, G, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { useFlow, usePages, Veil, type ArtProps, type Look, type Touch } from "./kit";
import type { PageId } from "./tale";

/*
  Glow: pools of colored light that melt into one another and never stop
  moving, with very large words over them. The light gathers under a finger.
*/
const LIGHT: Record<PageId, [string, string, string, string, string]> = {
  open: ["#24104f", "#ff5f6d", "#ffb347", "#7b2ff7", "#ff2e93"],
  surah: ["#06302f", "#00c9a7", "#c4f36b", "#0077b6", "#ffd166"],
  time: ["#3b0a2a", "#ff7a18", "#ff3d81", "#8e2de2", "#ffcf5c"],
  heart: ["#4a0620", "#ff2d55", "#ff9a8b", "#a4133c", "#ffc6a5"],
  saved: ["#2c1503", "#ffb000", "#ff6a00", "#c1121f", "#ffe08a"],
  words: ["#04204a", "#22b8ff", "#5effd1", "#3a4cff", "#b388ff"],
  next: ["#22083f", "#b84dff", "#ff5fa2", "#4d6bff", "#ffb86b"],
  share: ["#2a0b45", "#ff6b6b", "#ffd166", "#06d6a0", "#5b5bff"],
};
/* Drawn small and stretched: a pool of light has no edges to lose, and it costs a sixteenth. */
const SMALL = 96;
const Pool = memo(function Pool({ color, id }: { color: string; id: string }) {
  return (
    <Svg width={SMALL} height={SMALL}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.95} />
          <Stop offset="0.35" stopColor={color} stopOpacity={0.5} />
          <Stop offset="0.7" stopColor={color} stopOpacity={0.24} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={SMALL} height={SMALL} fill={`url(#${id})`} />
    </Svg>
  );
});

/* Home, width, how far it wanders and how fast. */
const POOLS = [
  { x: 0.12, y: 0.16, s: 1.75, r: 0.24, v: 0.31 },
  { x: 0.92, y: 0.3, s: 1.65, r: 0.26, v: -0.27 },
  { x: 0.2, y: 0.86, s: 1.85, r: 0.22, v: -0.36 },
  { x: 0.85, y: 0.9, s: 1.7, r: 0.25, v: 0.33 },
] as const;

function Drift({ k, color, id, w, h, t, touch }: { k: number; color: string; id: string; w: number; h: number; t: SharedValue<number>; touch: Touch }) {
  const p = POOLS[k];
  const style = useAnimatedStyle(() => {
    const a = t.value * p.v + k * 1.9;
    const x = p.x * w + Math.cos(a) * p.r * w + Math.sin(a * 1.7) * 26;
    const y = p.y * h + Math.sin(a * 1.23) * p.r * h * 0.7;
    const pull = touch.force.value * 0.55;
    const grow = 1 + 0.1 * Math.sin(a * 2.1 + k);
    return { transform: [{ translateX: x + (touch.x.value - x) * pull - SMALL / 2 }, { translateY: y + (touch.y.value - y) * pull - SMALL / 2 }, { scale: ((p.s * w) / SMALL) * grow }, { scaleY: 1.12 }] };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <Pool color={color} id={id} />
    </Animated.View>
  );
}

function Dark({ page, w, h, id }: { page: PageId; w: number; h: number; id: string }) {
  const c = LIGHT[page][0];
  return (
    <G>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c} stopOpacity={0.28} />
          <Stop offset="0.3" stopColor={c} stopOpacity={0.5} />
          <Stop offset="0.7" stopColor={c} stopOpacity={0.5} />
          <Stop offset="1" stopColor={c} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
    </G>
  );
}

function Art({ page, turn, w, h, still, touch }: ArtProps) {
  const pages = usePages(page, turn, 1200);
  const t = useFlow(turn, still);
  return (
    <View style={StyleSheet.absoluteFill}>
      {pages.map((x) => (
        <Veil key={x.turn} first={x.first || still} ms={1100} color={LIGHT[x.page][0]}>
          {POOLS.map((_, k) => (
            <Drift key={k} k={k} color={LIGHT[x.page][k + 1]} id={`pool-${x.turn}-${k}`} w={w} h={h} t={t} touch={touch} />
          ))}
          {/* Darker where the words are, so white stays easy to read over the brightest light. */}
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <Dark page={x.page} w={w} h={h} id={`dark-${x.turn}`} />
          </Svg>
        </Veil>
      ))}
    </View>
  );
}
function still(page: PageId, w: number, h: number) {
  const c = LIGHT[page];
  return (
    <G>
      <Rect width={w} height={h} fill={c[0]} />
      {POOLS.map((p, k) => (
        <G key={k}>
          <Defs>
            <RadialGradient id={`pool-still-${k}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={c[k + 1]} stopOpacity={0.95} />
              <Stop offset="0.35" stopColor={c[k + 1]} stopOpacity={0.7} />
              <Stop offset="0.7" stopColor={c[k + 1]} stopOpacity={0.24} />
              <Stop offset="1" stopColor={c[k + 1]} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={p.x * w - (p.s * w) / 2} y={p.y * h - (p.s * w) / 2} width={p.s * w} height={p.s * w} fill={`url(#pool-still-${k})`} />
        </G>
      ))}
      <Dark page={page} w={w} h={h} id="dark-still" />
    </G>
  );
}

export const glow: Look = { Art, still, tone: (p) => ({ ink: "#ffffff", on: LIGHT[p][0] }), bar: "#ffffff", ground: LIGHT.share[0], side: 26, size: 1.24, wait: 380 };
