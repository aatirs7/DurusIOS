/* eslint-disable no-restricted-syntax -- painted illustration: the sky and flower colours are artwork, not UI tokens; every UI colour still comes from the theme. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeIn,
  SlideInDown,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { MARGIN, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

import { STORY } from "./heroes";

/*
  Garden: the welcome tour in the style of an "adaptive welcome screen" the
  owner saw on X (13 Dec 2026): one painted garden that stays put while the
  sky changes behind it, the whole screen seen through a fine grid of small
  glass tiles, a small label top left, Skip top right, a bold left-aligned
  headline, dots and Next at the bottom.

  The content is Durus: five pages, one per tab in tab order, each showing
  that tab's live hero (./heroes) in a paper window. The sky walks through
  the day's five prayers, Fajr to Isha. The flowers are drawn in code.

  Shown in Settings, Preview onboarding and Run setup again; new learners
  still get the Story until the owner picks one.
*/

type Sky = { key: string; label: string; title: string; top: string; mid: string; low: string; tint: string; ink: string; soft: string };

/* Copy follows STORY (./heroes); only the headline is reworded for this layout. */
const PAGES: Sky[] = [
  { key: "search", label: "Search", title: "Ask the Quran\nanything.", top: "#97A3D2", mid: "#C6C2E0", low: "#F1D2C2", tint: "#C9C3E2", ink: "#16203A", soft: "#3F4A68" },
  { key: "read", label: "Read", title: "Read it\nword by word.", top: "#7FA9E4", mid: "#B9D2F0", low: "#DCE8F2", tint: "#BFD6F2", ink: "#16202E", soft: "#4C5868" },
  { key: "progress", label: "Progress", title: "See what\nyou carry.", top: "#F0D08E", mid: "#C9D2B4", low: "#6E9A58", tint: "#F3D39A", ink: "#1F2116", soft: "#4E513F" },
  { key: "learn", label: "Learn", title: "Learn the\nArabic.", top: "#E7A9A6", mid: "#B39FCB", low: "#7C76B4", tint: "#D9A8C2", ink: "#221A2A", soft: "#4F4459" },
  { key: "barakah", label: "Barakah", title: "Build your\nbarakah.", top: "#6F6CA8", mid: "#4D4C88", low: "#2E3164", tint: "#6C6AA8", ink: "#F4F2FA", soft: "#CFCCE6" },
];

/* The sky for one page; pages cross-fade. Behind everything, never under glass. */
function SkyLayer({ p, i, at, w, h }: { p: Sky; i: number; at: SharedValue<number>; w: number; h: number }) {
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(at.value - i)) }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={`gsky${i}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.top} />
            <Stop offset="0.6" stopColor={p.mid} />
            <Stop offset="1" stopColor={p.low} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#gsky${i})`} />
      </Svg>
    </Animated.View>
  );
}

/* A colour wash over the garden in the hour's light, cross-fading with the sky. */
function TintLayer({ p, i, at }: { p: Sky; i: number; at: SharedValue<number> }) {
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(at.value - i)) * 0.32 }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: p.tint }, fade]} />;
}

/* A five petal flower, drawn crisp: near the glass. */
function Flower({ x, y, r, rot = 0, petal = "#FBF7EE", edge = "#E9E1D2", center = "#E39A2E" }: { x: number; y: number; r: number; rot?: number; petal?: string; edge?: string; center?: string }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${rot})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <Ellipse key={a} cx={0} cy={-r * 0.55} rx={r * 0.42} ry={r * 0.58} fill={petal} stroke={edge} strokeWidth={0.6} transform={`rotate(${a})`} />
      ))}
      <Circle r={r * 0.16} fill="#F6E7B8" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <Path key={a} d={`M0 0 L0 ${-r * 0.3}`} stroke={center} strokeWidth={1.4} strokeLinecap="round" transform={`rotate(${a})`} />
      ))}
    </G>
  );
}

/* A bell flower in violet, crisp. */
function Bell({ x, y, r, rot = 0, color = "#8B7BD8" }: { x: number; y: number; r: number; rot?: number; color?: string }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${rot})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <Ellipse key={a} cx={0} cy={-r * 0.5} rx={r * 0.46} ry={r * 0.56} fill={color} opacity={0.85} transform={`rotate(${a})`} />
      ))}
      <Circle r={r * 0.2} fill="#5E4FB3" />
    </G>
  );
}

/* A flower far from the glass: only a soft round of colour. */
function Soft({ x, y, r, color, id }: { x: number; y: number; r: number; color: string; id: string }) {
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.85} />
          <Stop offset="0.55" stopColor={color} stopOpacity={0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={x} cy={y} r={r} fill={`url(#${id})`} />
    </>
  );
}

/* The garden, laid out on a 390 x 844 canvas and scaled to the screen. It sways a little. */
function GardenArt({ w, h, still }: { w: number; h: number; still: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    t.value = withRepeat(withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [still, t]);
  const sway = useAnimatedStyle(() => ({ transform: [{ translateX: (t.value - 0.5) * 8 }, { translateY: (0.5 - t.value) * 4 }, { rotate: `${(t.value - 0.5) * 0.6}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, sway]}>
      <Svg width={w} height={h} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        {/* Far flowers, blurred. */}
        <Soft id="s1" x={300} y={330} r={70} color="#FFFFFF" />
        <Soft id="s2" x={240} y={440} r={60} color="#F4F0F8" />
        <Soft id="s3" x={330} y={520} r={75} color="#FFFFFF" />
        <Soft id="s4" x={110} y={560} r={60} color="#C9B8EE" />
        <Soft id="s5" x={300} y={700} r={80} color="#8E7FD6" />
        <Soft id="s6" x={90} y={720} r={70} color="#A996E2" />
        <Soft id="s7" x={210} y={600} r={45} color="#E7DDF7" />
        <Soft id="s8" x={350} y={250} r={40} color="#FFFFFF" />
        {/* Near flowers, crisp, down the left, as in the video. */}
        <Flower x={150} y={300} r={34} rot={12} />
        <Flower x={95} y={360} r={30} rot={-20} />
        <Flower x={140} y={430} r={32} rot={30} />
        <Flower x={110} y={500} r={26} rot={-8} />
        <Flower x={205} y={360} r={22} rot={40} />
        <Flower x={340} y={170} r={14} rot={20} />
        <Bell x={250} y={640} r={34} rot={10} />
        <Bell x={140} y={770} r={30} rot={-15} />
        <Bell x={300} y={760} r={26} rot={25} color="#7D6FD0" />
        <Bell x={190} y={545} r={14} rot={0} color="#B7A2E6" />
        {/* Grass at the foot. */}
        {[20, 55, 80, 120, 160, 200, 235, 270, 310, 350, 375].map((x, i) => (
          <Path key={x} d={`M${x} 844 Q${x + (i % 2 ? 8 : -8)} ${800 - (i % 3) * 14} ${x + (i % 2 ? 14 : -10)} ${780 - (i % 4) * 12}`} stroke="#5E8B4A" strokeWidth={2.2} fill="none" opacity={0.8} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/* The glass: a fine grid of small square tiles, each lit on one edge and shaded on the other. */
function GlassGrid({ w, h }: { w: number; h: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={w} height={h}>
        <Defs>
          <Pattern id="tiles" width={7} height={7} patternUnits="userSpaceOnUse">
            <Rect width={7} height={7} fill="#FFFFFF" opacity={0.07} />
            <Path d="M0 0.4H7M0.4 0V7" stroke="#FFFFFF" strokeWidth={0.7} opacity={0.38} />
            <Path d="M0 6.6H7M6.6 0V7" stroke="#1A2240" strokeWidth={0.6} opacity={0.1} />
          </Pattern>
          <LinearGradient id="frost" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.12} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.04} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.1} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill="url(#frost)" />
        <Rect width={w} height={h} fill="url(#tiles)" />
      </Svg>
    </View>
  );
}

/* The three looks the owner can pick from in Settings (Onboarding look). */
export type GardenStyle = "window" | "sheet" | "cards";
export const GARDEN_STYLES: { value: GardenStyle; label: string }[] = [
  { value: "window", label: "Window" },
  { value: "sheet", label: "Sheet" },
  { value: "cards", label: "Cards" },
];

/* The heroes are laid out for a phone 390 wide; this draws one at that size and scales it into a smaller box. */
const PHONE_W = 390;
function ScaledHero({ index, w, h, active, still }: { index: number; w: number; h: number; active: boolean; still: boolean }) {
  const Hero = STORY[index].Hero;
  const s = w / PHONE_W;
  const W = PHONE_W;
  const H = h / s;
  return (
    <View style={{ width: w, height: h, overflow: "hidden" }}>
      <View style={{ width: W, height: H, marginLeft: -(W - w) / 2, marginTop: -(H - h) / 2, transform: [{ scale: s }] }}>
        <Hero width={W} height={H} active={active} still={still} />
      </View>
    </View>
  );
}

/* Page state shared by the looks. `follow` false: the caller drives `at` itself (the cards follow the finger). */
function useTour(onDone: () => void, follow = true) {
  const still = useReducedMotion();
  const [page, setPage] = useState(0);
  const at = useSharedValue(0);
  const done = useRef(false);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    onDone();
  }, [onDone]);
  const go = useCallback(
    (next: number) => {
      if (next < 0) return;
      if (next >= PAGES.length) return finish();
      haptics.select();
      setPage(next);
    },
    [finish],
  );
  useEffect(() => {
    if (!follow) return;
    at.value = withTiming(page, { duration: still ? 0 : 1000, easing: Easing.inOut(Easing.cubic) });
  }, [page, still, at, follow]);
  const pageRef = useRef(page);
  pageRef.current = page;
  const step = useCallback((d: number) => go(pageRef.current + d), [go]);
  const swipe = Gesture.Pan()
    .activeOffsetX([-20, 20])
    .failOffsetY([-20, 20])
    .onEnd((e) => {
      "worklet";
      if (e.translationX < -50) runOnJS(step)(1);
      else if (e.translationX > 50) runOnJS(step)(-1);
    });
  return { still, page, setPage, at, go, finish, swipe, last: page === PAGES.length - 1 };
}

/* Sky, garden, the hour's wash and the glass tiles. `drift` slides the garden a little as the pages turn. */
function Backdrop({ at, still, drift = 0, lift = 0 }: { at: SharedValue<number>; still: boolean; drift?: number; lift?: number }) {
  const { width: w, height: h } = useWindowDimensions();
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -at.value * drift }] }));
  return (
    <>
      {PAGES.map((x, i) => (
        <SkyLayer key={x.key} p={x} i={i} at={at} w={w} h={h} />
      ))}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: -lift, bottom: lift, left: -drift * 2, right: -drift * 2 }, slide]}>
        <GardenArt w={w + drift * 4} h={h} still={still} />
      </Animated.View>
      {PAGES.map((x, i) => (
        <TintLayer key={x.key} p={x} i={i} at={at} />
      ))}
      <GlassGrid w={w} h={h} />
    </>
  );
}

function TopRow({ label, color, ink, last, onSkip }: { label: string; color: string; ink: string; last: boolean; onSkip: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 11, letterSpacing: 2, color }}>{label.toUpperCase()}</Text>
      {!last ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Skip" onPress={onSkip} hitSlop={10}>
          <Glass interactive style={{ borderRadius: 16, paddingHorizontal: space(1.5), height: 30, justifyContent: "center", overflow: "hidden" }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: ink }}>Skip</Text>
          </Glass>
        </Pressable>
      ) : (
        <View style={{ height: 30 }} />
      )}
    </View>
  );
}

function BottomRow({ page, ink, last, onNext }: { page: number; ink: string; last: boolean; onNext: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: PAGES.length, now: page + 1 }} style={{ flexDirection: "row", gap: 5, alignItems: "center" }}>
        {PAGES.map((x, i) => (
          <View key={x.key} style={{ width: i === page ? 20 : 6, height: 6, borderRadius: 3, backgroundColor: ink, opacity: i === page ? 0.85 : 0.3 }} />
        ))}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={last ? "Get started" : "Next"} onPress={onNext} hitSlop={8}>
        <Glass interactive style={{ borderRadius: 24, paddingHorizontal: space(2.75), height: 48, justifyContent: "center", overflow: "hidden" }}>
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 16, color: ink }}>{last ? "Get started" : "Next"}</Text>
        </Glass>
      </Pressable>
    </View>
  );
}

/* A paper card for a hero. Never faded (the heroes hold glass). */
function useCardStyle() {
  const theme = useTheme();
  return {
    borderRadius: 26,
    overflow: "hidden" as const,
    backgroundColor: withAlpha(theme.colors.paper, 0.96),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: withAlpha(theme.colors.surface, 0.8),
  };
}
const SHADOW = { shadowColor: "#1A2240", shadowOpacity: 0.14, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } };

/* 1. Window: the headline on the sky, the demo in a compact window, the garden open below it. */
function WindowLook({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone);
  const card = useCardStyle();
  const p = PAGES[t.page];
  const cw = Math.min(w - MARGIN * 2, 320);
  const ch = Math.min(h * 0.4, 340);
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Backdrop at={t.at} still={t.still} />
        <View style={{ flex: 1, paddingTop: insets.top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingHorizontal: MARGIN }}>
          <TopRow label={p.label} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
          <Animated.View key={t.page} entering={t.still ? undefined : FadeIn.duration(600).easing(Easing.out(Easing.cubic))} style={{ marginTop: space(2), gap: space(1) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 32, lineHeight: 36, letterSpacing: -0.7, color: p.ink }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, maxWidth: 310 }}>{STORY[t.page].line}</Text>
          </Animated.View>
          <View style={[{ alignSelf: "center", marginTop: space(3), borderRadius: 26 }, SHADOW]}>
            <View testID="garden-window" style={[card, { width: cw, height: ch }]}>
              <ScaledHero key={p.key} index={t.page} w={cw} h={ch} active still={t.still} />
            </View>
          </View>
          <View style={{ flex: 1 }} />
          <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </View>
      </View>
    </GestureDetector>
  );
}

/* 2. Sheet: a big centred headline over the garden, the demo on a paper sheet risen from the bottom. */
function SheetLook({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const theme = useTheme();
  const t = useTour(onDone);
  const p = PAGES[t.page];
  const sheetH = Math.round(h * 0.5);
  const heroH = sheetH - insets.bottom - space(1.5) - 48 - space(3);
  const heroW = w - MARGIN * 2;
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Backdrop at={t.at} still={t.still} lift={Math.round(h * 0.2)} />
        <View style={{ paddingTop: insets.top + space(1.5), paddingHorizontal: MARGIN }}>
          <TopRow label={p.label} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
        </View>
        <Animated.View key={t.page} entering={t.still ? undefined : FadeIn.duration(600).easing(Easing.out(Easing.cubic))} style={{ alignItems: "center", paddingHorizontal: MARGIN, marginTop: space(4), gap: space(1.25) }}>
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 38, lineHeight: 42, letterSpacing: -0.9, color: p.ink, textAlign: "center" }}>{p.title}</Text>
          <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, maxWidth: 300, textAlign: "center" }}>{STORY[t.page].line}</Text>
        </Animated.View>
        <Animated.View
          entering={t.still ? undefined : SlideInDown.duration(700).easing(Easing.out(Easing.cubic))}
          style={[
            {
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: sheetH,
              borderTopLeftRadius: 34,
              borderTopRightRadius: 34,
              backgroundColor: withAlpha(theme.colors.paper, 0.97),
              paddingTop: space(1),
              paddingHorizontal: MARGIN,
              paddingBottom: insets.bottom + space(1.5),
            },
            SHADOW,
          ]}
        >
          <View style={{ alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: theme.colors.rule, marginBottom: space(1) }} />
          <View testID="garden-window" style={{ height: heroH, overflow: "hidden" }}>
            <ScaledHero key={p.key} index={t.page} w={heroW} h={heroH} active still={t.still} />
          </View>
          <View style={{ flex: 1 }} />
          <BottomRow page={t.page} ink={theme.colors.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/* 3. Cards: every tab a small card in a row you swipe through; the sky follows your finger and the garden drifts behind. */
function CardsLook({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone, false);
  const card = useCardStyle();
  const p = PAGES[t.page];
  const cw = Math.round(w * 0.66);
  const ch = Math.round(Math.min(cw * 1.4, h * 0.46));
  const gap = space(1.5);
  const stride = cw + gap;
  const side = (w - cw) / 2;
  const list = useRef<Animated.ScrollView>(null);
  /* Only the shared value goes into the worklet, never the tour object (it holds JS functions). */
  const at = t.at;
  const onScroll = useAnimatedScrollHandler((e) => {
    at.value = e.contentOffset.x / stride;
  });
  const settle = (x: number) => {
    const n = Math.max(0, Math.min(PAGES.length - 1, Math.round(x / stride)));
    if (n !== t.page) {
      haptics.select();
      t.setPage(n);
    }
  };
  const next = () => {
    if (t.last) return t.finish();
    list.current?.scrollTo({ x: (t.page + 1) * stride, animated: !t.still });
    t.setPage(t.page + 1);
    haptics.select();
  };
  return (
    <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
      <Backdrop at={t.at} still={t.still} drift={18} />
      <View style={{ paddingTop: insets.top + space(1.5), paddingHorizontal: MARGIN }}>
        <TopRow label={p.label} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
      </View>
      <View style={{ flex: 1 }} />
      <Animated.ScrollView
        ref={list}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={stride}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: side, gap, paddingVertical: space(2) }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.x)}
        style={{ flexGrow: 0 }}
      >
        {PAGES.map((x, i) => (
          <CardTilt key={x.key} i={i} at={t.at}>
            <View testID={i === t.page ? "garden-window" : undefined} style={[card, { width: cw, height: ch }]}>
              <ScaledHero key={i === t.page ? "on" : "off"} index={i} w={cw} h={ch} active={i === t.page} still={t.still || i !== t.page} />
            </View>
          </CardTilt>
        ))}
      </Animated.ScrollView>
      <Animated.View key={t.page} entering={t.still ? undefined : FadeIn.duration(500)} style={{ alignItems: "center", paddingHorizontal: MARGIN, gap: space(1), minHeight: 120 }}>
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 28, lineHeight: 32, letterSpacing: -0.6, color: p.ink, textAlign: "center" }}>{p.title.replace("\n", " ")}</Text>
        <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, maxWidth: 310, textAlign: "center" }}>{STORY[t.page].line}</Text>
      </Animated.View>
      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: MARGIN, paddingBottom: insets.bottom + space(1.5) }}>
        <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={next} />
      </View>
    </View>
  );
}

/* Side cards sit a little smaller and lower. Transform only, so the glass inside keeps drawing. */
function CardTilt({ i, at, children }: { i: number; at: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => {
    const d = Math.min(1, Math.abs(at.value - i));
    return { transform: [{ scale: 1 - d * 0.08 }, { translateY: d * 10 }] };
  });
  return <Animated.View style={[style, SHADOW, { borderRadius: 26 }]}>{children}</Animated.View>;
}

export function Garden({ onDone, look = "window" }: { onDone: () => void; look?: GardenStyle }) {
  if (look === "sheet") return <SheetLook onDone={onDone} />;
  if (look === "cards") return <CardsLook onDone={onDone} />;
  return <WindowLook onDone={onDone} />;
}
