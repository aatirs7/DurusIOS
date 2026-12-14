/* eslint-disable no-restricted-syntax -- painted illustration: petal and vine colours are artwork drawn on the sky, not UI tokens. */
import { useMemo } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedProps, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";

import { Text } from "@/components/Text";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

import { BottomRow, Flower, GlassGrid, PAGES, TopRow, useTour } from "./Garden";
import { STORY } from "./heroes";
import { MiniDemo } from "./Hybrid";
import { BLOOMS, Sky } from "./Quiet";

/*
  Two more looks with the mini demos (13 Dec), both about the five tabs being
  one journey rather than five separate pages:

  - Wheel: one flower with five petals, one per tab. Each page turns the
    flower so its tab's petal points up, and that petal swells and brightens
    while the others rest. Turning back turns it back.
  - Vine: a vine climbs the left edge as you go. Each tab is a bud on it
    that opens when you reach it; by the last page the vine reaches the top
    in full flower. The words and the mini demo sit beside it.
*/

const ARC = 72;

/* One petal of the wheel. It swells and brightens as its page comes round. */
function WheelPetal({ i, size, at, color }: { i: number; size: number; at: SharedValue<number>; color: string }) {
  const r = size / 2;
  const a = i * ARC;
  const st = useAnimatedStyle(() => {
    const near = 1 - Math.min(1, Math.abs(at.value - i));
    return { opacity: 0.45 + near * 0.55, transform: [{ rotate: `${a}deg` }, { scale: 0.86 + near * 0.22 }] };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, st]}>
      <Svg width={size} height={size} viewBox={`${-r} ${-r} ${size} ${size}`}>
        <Ellipse cx={0} cy={-r * 0.5} rx={r * 0.3} ry={r * 0.46} fill={color} />
        <Path d={`M0 ${-r * 0.12} L0 ${-r * 0.78}`} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1.2} />
      </Svg>
    </Animated.View>
  );
}

function Wheel({ size, at }: { size: number; at: SharedValue<number> }) {
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${-at.value * ARC}deg` }] }));
  const r = size / 2;
  return (
    <Animated.View style={[{ width: size, height: size }, turn]}>
      {PAGES.map((x, i) => (
        <WheelPetal key={x.key} i={i} size={size} at={at} color={BLOOMS[x.key].petal} />
      ))}
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={r} cy={r} r={r * 0.15} fill="#F6E7B8" />
        <Circle cx={r} cy={r} r={r * 0.08} fill="#E39A2E" opacity={0.8} />
      </Svg>
    </Animated.View>
  );
}

export function WheelLook({ onDone, top = 0 }: { onDone: () => void; top?: number }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone);
  const p = PAGES[t.page];
  const size = Math.min(w * 0.5, h * 0.24, 210);
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Sky at={t.at} />
        <GlassGrid w={w} h={h} />
        <View style={{ flex: 1, paddingTop: insets.top + top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingHorizontal: MARGIN }}>
          <TopRow label={`${p.label}  ·  ${t.page + 1} of ${PAGES.length}`} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
          <View style={{ flex: 0.5 }} />
          <View style={{ alignItems: "center" }}>
            <Wheel size={size} at={t.at} />
          </View>
          <Animated.View key={`t${t.page}`} entering={t.still ? undefined : FadeIn.duration(600).delay(300)} style={{ alignItems: "center", marginTop: space(2.5), gap: space(0.75) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 30, lineHeight: 34, letterSpacing: -0.8, color: p.ink, textAlign: "center" }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, textAlign: "center", maxWidth: 300 }}>{STORY[t.page].line}</Text>
          </Animated.View>
          <Animated.View key={`d${p.key}`} entering={t.still ? undefined : FadeInDown.duration(600).delay(700).easing(Easing.out(Easing.cubic))} style={{ marginTop: space(3) }}>
            <MiniDemo pageKey={p.key} p={p} still={t.still} />
          </Animated.View>
          <View style={{ flex: 1 }} />
          <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </View>
      </View>
    </GestureDetector>
  );
}

/* ---------- Vine ---------- */

const APath = Animated.createAnimatedComponent(Path);
const VINE_X = 26;

/* The vine as points every 8 px from the foot of the screen to the top, swaying gently left and right. */
function useVine(h: number, topY: number) {
  return useMemo(() => {
    const pts: { x: number; y: number }[] = [];
    for (let y = h; y >= topY; y -= 8) pts.push({ x: VINE_X + Math.sin((h - y) / 70) * 10, y });
    let len = 0;
    const at: number[] = [0];
    for (let k = 1; k < pts.length; k++) {
      len += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
      at.push(len);
    }
    const d = pts.map((q, k) => `${k ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" ");
    /* Where each tab's bud sits: evenly up the vine, the last at the top. */
    const buds = PAGES.map((_, i) => {
      const want = ((i + 1) / PAGES.length) * len;
      const k = Math.max(0, at.findIndex((v) => v >= want));
      return pts[k] ?? pts[pts.length - 1];
    });
    return { d, len, buds };
  }, [h, topY]);
}

/* A bud that opens when the vine reaches it, and leans out to the side it grows on. */
function VineBud({ i, x, y, at, color }: { i: number; x: number; y: number; at: SharedValue<number>; color: string }) {
  const st = useAnimatedStyle(() => {
    const open = Math.min(1, Math.max(0, (at.value - i) * 1.6 + 1));
    return { opacity: open, transform: [{ scale: open }, { rotate: `${(1 - open) * -50}deg` }] };
  });
  const s = 22;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: x - s, top: y - s, width: s * 2, height: s * 2 }, st]}>
      <Svg width={s * 2} height={s * 2}>
        <Flower x={s} y={s} r={s * 0.9} rot={i * 17} petal={color} edge={color} />
      </Svg>
    </Animated.View>
  );
}

export function VineLook({ onDone, top = 0 }: { onDone: () => void; top?: number }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone);
  const p = PAGES[t.page];
  const topY = insets.top + top + space(6);
  const vine = useVine(h, topY);
  const len = vine.len;
  const at = t.at;
  /* The vine reaches the next bud as each page comes in. */
  const grow = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - Math.min(1, (at.value + 1) / 5)) }));
  const leafSpots = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    for (let k = 1; k < 14; k++) {
      const y = h - ((h - topY) * k) / 14;
      out.push({ x: VINE_X + Math.sin((h - y) / 70) * 10, y });
    }
    return out;
  }, [h, topY]);
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Sky at={t.at} />
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={w} height={h}>
            <APath d={vine.d} stroke="#5E8B4A" strokeWidth={3} fill="none" strokeLinecap="round" strokeDasharray={`${len} ${len}`} animatedProps={grow} />
          </Svg>
        </View>
        {leafSpots.map((q, k) => (
          <Leaf key={k} x={q.x} y={q.y} side={k % 2 ? 1 : -1} frac={(h - q.y) / (h - topY)} at={t.at} />
        ))}
        {vine.buds.map((b, i) => (
          <VineBud key={PAGES[i].key} i={i} x={b.x} y={b.y} at={t.at} color={BLOOMS[PAGES[i].key].petal} />
        ))}
        <GlassGrid w={w} h={h} />
        <View style={{ flex: 1, paddingTop: insets.top + top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingLeft: MARGIN + 44, paddingRight: MARGIN }}>
          <TopRow label={p.label} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
          <Animated.View key={t.page} entering={t.still ? undefined : FadeIn.duration(700)} style={{ marginTop: space(4), gap: space(1) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 38, lineHeight: 42, letterSpacing: -1, color: p.ink }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft }}>{STORY[t.page].line}</Text>
          </Animated.View>
          <Animated.View key={`d${p.key}`} entering={t.still ? undefined : FadeInDown.duration(600).delay(500).easing(Easing.out(Easing.cubic))} style={{ marginTop: space(4) }}>
            <MiniDemo pageKey={p.key} p={p} still={t.still} />
          </Animated.View>
          <View style={{ flex: 1 }} />
          <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </View>
      </View>
    </GestureDetector>
  );
}

/* A leaf on the vine, on alternating sides; it shows once the vine has grown past it. */
function Leaf({ x, y, side, frac, at }: { x: number; y: number; side: number; frac: number; at: SharedValue<number> }) {
  const st = useAnimatedStyle(() => {
    const on = Math.min(1, Math.max(0, ((at.value + 1) / 5 - frac) * 8));
    return { opacity: on, transform: [{ scale: 0.4 + on * 0.6 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: x - 20, top: y - 20, width: 40, height: 40 }, st]}>
      <Svg width={40} height={40}>
        <Path d={`M20 20 q${side * 12} -4 ${side * 16} -14 q${-side * 10} 2 ${-side * 16} 14`} fill="#6E9A58" opacity={0.85} />
      </Svg>
    </Animated.View>
  );
}
