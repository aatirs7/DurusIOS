/* eslint-disable no-restricted-syntax -- artwork: the paper's own colours, not UI tokens. */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, G, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { between, chance, mix, seedOf, smooth, type ArtProps, type Look, type Touch } from "./kit";
import type { PageId } from "./tale";

/*
  Cut paper: sheets of colored card, one behind another, each with a hole cut
  in it, and light behind them all. Going on takes you through the opening,
  sheet by sheet, to the next one. A finger leans them, near sheets most.
*/
const PAPER: Record<PageId, string[]> = {
  open: ["#fff0d2", "#ffc27a", "#f58a5b", "#d9534f", "#9c2f55", "#5a1e4a"],
  surah: ["#fff6d8", "#d9dd8a", "#7fb884", "#2f8a7a", "#14606a", "#0c3f4c"],
  time: ["#fff3dc", "#ffd3c2", "#f39aa0", "#cf5f86", "#8a3a78", "#4a2360"],
  heart: ["#fff1e4", "#ffc3b0", "#f07f78", "#c8404f", "#8f2340", "#551230"],
  saved: ["#fdf6e0", "#f6d684", "#e3a23f", "#b5682a", "#74401f", "#432314"],
  words: ["#f7fbe8", "#bfe3dc", "#6fbccb", "#2f87ab", "#1f5a86", "#173a5e"],
  next: ["#fff4d6", "#ffd06b", "#f59b3d", "#dd5f3c", "#a03352", "#5a1e4a"],
  share: ["#fff0d2", "#ffc27a", "#ee7f6d", "#b8487a", "#5b3b86", "#263f73"],
};
/* How many waves the cut has, how deep, and what grows along it: 0 leaves, 1 flowers, 2 nothing. */
const CUT: Record<PageId, [number, number, 0 | 1 | 2]> = { open: [9, 0.05, 0], surah: [6, 0.09, 1], time: [18, 0.03, 2], heart: [4, 0.08, 0], saved: [8, 0.07, 1], words: [12, 0.05, 1], next: [3, 0.09, 0], share: [8, 0.1, 1] };
const SHEETS = 6;
/* Each sheet is a little larger than the screen, so leaning it never shows its edge. */
const OVER = 1.14;

type Sheet = { hole: string; grown: string; hearts: string; body: string; heart: string };
function cut(page: PageId, w: number, h: number): Sheet[] {
  const [m, amp, kind] = CUT[page];
  const R = chance(seedOf(page));
  return Array.from({ length: SHEETS }, (_, l) => {
    const deep = l / (SHEETS - 1);
    const a = w * (0.43 + deep * 0.25);
    const b = h * (0.27 + deep * 0.3);
    const ph = l * 0.75 + R();
    const pts = Array.from({ length: 120 }, (_, i) => {
      const t = (i / 120) * Math.PI * 2;
      const r = 1 + amp * (Math.cos(m * t + ph) + 0.35 * Math.sin((m + 3) * t - ph)) * (0.6 + l * 0.12);
      return [Math.cos(t) * a * r, Math.sin(t) * b * r] as const;
    });
    let grown = "";
    let hearts = "";
    if (kind === 1 ? l % 2 === 0 : kind === 0 && l % 2 === 0) {
      const n = 24 + l * 6;
      for (let i = 0; i < n; i++) {
        const v = pts[Math.floor(((i + R() * 0.5) / n) * 120) % 120];
        const z = mix(20, 42, R()) * (w / 393) * (1 + deep * 0.4);
        const turn = Math.atan2(-v[1] / b, -v[0] / a) + (R() - 0.5) * 1.1;
        const at = (x: number, y: number) => `${(v[0] + x * Math.cos(turn) - y * Math.sin(turn)).toFixed(1)} ${(v[1] + x * Math.sin(turn) + y * Math.cos(turn)).toFixed(1)}`;
        if (kind === 0) grown += `M${at(-6, 0)}Q${at(z * 0.45, -z * 0.36)} ${at(z, 0)}Q${at(z * 0.45, z * 0.36)} ${at(-6, 0)}Z`;
        else {
          for (let e = 0; e < 5; e++) {
            const f = (e / 5) * Math.PI * 2;
            const c = [z * 0.25 + Math.cos(f) * z * 0.3, Math.sin(f) * z * 0.3];
            const r = (z * 0.26).toFixed(1);
            grown += `M${at(c[0] - z * 0.26, c[1])}A${r} ${r} 0 1 1 ${at(c[0] + z * 0.26, c[1])}A${r} ${r} 0 1 1 ${at(c[0] - z * 0.26, c[1])}Z`;
          }
          const r = (z * 0.1).toFixed(1);
          hearts += `M${at(z * 0.15, 0)}A${r} ${r} 0 1 1 ${at(z * 0.35, 0)}A${r} ${r} 0 1 1 ${at(z * 0.15, 0)}Z`;
        }
      }
    }
    return { hole: smooth(pts), grown, hearts, body: between(PAPER[page], 0.22 + 0.78 * deep), heart: between(PAPER[page], 0.05) };
  });
}

/* One sheet. Its shadow is wide soft strokes on the cut, whose outer half the card then covers. */
function Cut({ s, w, h }: { s: Sheet; w: number; h: number }) {
  const [W, H] = [w * OVER, h * OVER];
  return (
    <G>
      <G transform="translate(0 8)">
        {[40, 31, 23, 16, 10, 5].map((k) => (
          <Path key={k} d={s.hole + s.grown} stroke="#2a081c" strokeOpacity={0.05} strokeWidth={k} strokeLinejoin="round" fill="none" />
        ))}
      </G>
      <Path d={s.grown} fill={s.body} />
      <Path d={s.hearts} fill={s.heart} />
      <Path d={`M${-W} ${-H}H${W}V${H}H${-W}Z${s.hole}`} fill={s.body} fillRule="evenodd" />
      <Path d={s.hole} stroke="#ffffff" strokeOpacity={0.28} strokeWidth={1.4} fill="none" />
    </G>
  );
}
const Card = memo(function Card({ s, w, h }: { s: Sheet; w: number; h: number }) {
  const [W, H] = [w * OVER, h * OVER];
  return (
    <Svg width={W} height={H} viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`}>
      <Cut s={s} w={w} h={h} />
    </Svg>
  );
});
function Behind({ page, w, h, id }: { page: PageId; w: number; h: number; id: string }) {
  const p = PAPER[page];
  return (
    <G>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="47%" r="62%">
          <Stop offset="0" stopColor="#fffaf0" />
          <Stop offset="0.45" stopColor={p[0]} />
          <Stop offset="1" stopColor={p[1]} />
        </RadialGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
    </G>
  );
}
function still(page: PageId, w: number, h: number) {
  return (
    <G>
      <Behind page={page} w={w} h={h} id="paper-still" />
      <G transform={`translate(${w / 2} ${h / 2})`}>
        {cut(page, w, h).map((s, l) => (
          <Cut key={l} s={s} w={w} h={h} />
        ))}
      </G>
    </G>
  );
}

function Leaning({ l, s, w, h, come, go, sway, touch }: { l: number; s: Sheet; w: number; h: number; come: SharedValue<number>; go: SharedValue<number>; sway: SharedValue<number>; touch: Touch }) {
  const style = useAnimatedStyle(() => {
    const near = (l - 1) * 0.55;
    const lean = (v: number) => Math.max(-14, Math.min(14, v));
    const into = go.value * 2.4 * (1 + l * 0.22);
    return {
      opacity: 1 - Math.max(0, Math.min(1, (go.value - 0.5) / 0.4)),
      transform: [{ translateX: (lean(touch.dx.value * 0.12) + Math.sin(sway.value) * 3) * near }, { translateY: (lean(touch.dy.value * 0.12) + Math.cos(sway.value * 0.83) * 3) * near }, { scale: 1 + into + come.value * 0.02 * (l + 1) }],
    };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: (w * (1 - OVER)) / 2, top: (h * (1 - OVER)) / 2 }, style]}>
      <Card s={s} w={w} h={h} />
    </Animated.View>
  );
}

function Stack({ page, leaving, w, h, still, touch, sway }: { page: PageId; leaving: boolean; w: number; h: number; still: boolean; touch: Touch; sway: SharedValue<number> }) {
  const sheets = useMemo(() => cut(page, w, h), [page, w, h]);
  const come = useSharedValue(still ? 0 : 1);
  const go = useSharedValue(0);
  useEffect(() => {
    come.value = withTiming(0, { duration: 1300, easing: Easing.out(Easing.cubic) });
  }, [come]);
  useEffect(() => {
    if (leaving) go.value = withTiming(1, { duration: still ? 1 : 1250, easing: Easing.inOut(Easing.cubic) });
  }, [leaving, go, still]);
  const light = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, go.value * 4) }));
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, light]}>
        <Svg width={w} height={h}>
          <Behind page={page} w={w} h={h} id={`paper-${page}`} />
        </Svg>
      </Animated.View>
      {sheets.map((s, l) => (
        <Leaning key={l} l={l} s={s} w={w} h={h} come={come} go={go} sway={sway} touch={touch} />
      ))}
    </View>
  );
}

function Art({ page, turn, w, h, still, touch }: ArtProps) {
  const [stack, setStack] = useState<{ page: PageId; turn: number }[]>([{ page, turn }]);
  const last = useRef(turn);
  useEffect(() => {
    if (last.current === turn) return;
    last.current = turn;
    setStack((x) => [{ page, turn }, x[0]]);
    const id = setTimeout(() => setStack((x) => x.slice(0, 1)), still ? 60 : 1300);
    return () => clearTimeout(id);
  }, [page, turn, still]);
  const sway = useSway(still);
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* The new one lies under the one being passed through. */}
      {stack.map((x, k) => (
        <Stack key={x.turn} page={x.page} leaving={k > 0} w={w} h={h} still={still} touch={touch} sway={sway} />
      ))}
    </View>
  );
}
function useSway(still: boolean) {
  const t = useSharedValue(0);
  useEffect(() => {
    /* A slow lean for as long as anyone would stay on the story. */
    if (!still) t.value = withTiming(300, { duration: 600000, easing: Easing.linear });
  }, [t, still]);
  return t;
}

export const paper: Look = { Art, still, tone: () => ({ ink: "#3b1230", on: "#fff1dc" }), bar: "#fff1dc", ground: PAPER.share[5], side: 62, size: 0.9, wait: 750 };
