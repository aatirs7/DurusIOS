/* eslint-disable no-restricted-syntax -- painted illustration: the sky and flower colours are artwork, not UI tokens; every UI colour still comes from the theme. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeIn,
  runOnJS,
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

export function Garden({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const still = useReducedMotion();
  const [page, setPage] = useState(0);
  const at = useSharedValue(0);
  const done = useRef(false);
  const theme = useTheme();
  const [win, setWin] = useState({ width: 0, height: 0 });
  const p = PAGES[page];
  const Hero = STORY[page].Hero;
  const last = page === PAGES.length - 1;

  const go = useCallback(
    (next: number) => {
      if (next < 0) return;
      if (next >= PAGES.length) {
        if (!done.current) {
          done.current = true;
          onDone();
        }
        return;
      }
      haptics.select();
      setPage(next);
    },
    [onDone],
  );
  useEffect(() => {
    at.value = withTiming(page, { duration: still ? 0 : 1000, easing: Easing.inOut(Easing.cubic) });
  }, [page, still, at]);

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

  return (
    <GestureDetector gesture={swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        {PAGES.map((x, i) => (
          <SkyLayer key={x.key} p={x} i={i} at={at} w={w} h={h} />
        ))}
        <GardenArt w={w} h={h} still={still} />
        {PAGES.map((x, i) => (
          <TintLayer key={x.key} p={x} i={i} at={at} />
        ))}
        <GlassGrid w={w} h={h} />

        <View style={{ flex: 1, paddingTop: insets.top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingHorizontal: MARGIN }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 11, letterSpacing: 2, color: p.soft }}>{p.label.toUpperCase()}</Text>
            {!last ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Skip" onPress={onDone} hitSlop={10}>
                <Glass interactive style={{ borderRadius: 16, paddingHorizontal: space(1.5), height: 30, justifyContent: "center", overflow: "hidden" }}>
                  <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink }}>Skip</Text>
                </Glass>
              </Pressable>
            ) : (
              <View style={{ height: 30 }} />
            )}
          </View>

          <Animated.View key={page} entering={still ? undefined : FadeIn.duration(600).easing(Easing.out(Easing.cubic))} style={{ marginTop: space(2), gap: space(1) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 32, lineHeight: 36, letterSpacing: -0.7, color: p.ink }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, maxWidth: 310 }}>{STORY[page].line}</Text>
          </Animated.View>

          {/* The tab's live hero in a paper window. Not faded: the heroes hold glass,
              which does not draw under an animated opacity. Remounted per page so each starts fresh. */}
          <View
            testID="garden-window"
            onLayout={(e) => setWin({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
            style={{
              flex: 1,
              marginTop: space(2),
              marginBottom: space(2),
              borderRadius: 28,
              overflow: "hidden",
              backgroundColor: withAlpha(theme.colors.paper, 0.9),
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: withAlpha(theme.colors.surface, 0.7),
              shadowColor: theme.colors.ink,
              shadowOpacity: 0.12,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 6 },
            }}
          >
            {win.width > 0 ? (
              <View key={p.key} style={{ flex: 1 }}>
                <Hero width={win.width} height={win.height} active still={still} />
              </View>
            ) : null}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: PAGES.length, now: page + 1 }} style={{ flexDirection: "row", gap: 5, alignItems: "center" }}>
              {PAGES.map((x, i) => (
                <View key={x.key} style={{ width: i === page ? 20 : 6, height: 6, borderRadius: 3, backgroundColor: p.ink, opacity: i === page ? 0.85 : 0.3 }} />
              ))}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={last ? "Get started" : "Next"} onPress={() => go(page + 1)} hitSlop={8}>
              <Glass interactive style={{ borderRadius: 24, paddingHorizontal: space(2.75), height: 48, justifyContent: "center", overflow: "hidden" }}>
                <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 16, color: p.ink }}>{last ? "Get started" : "Next"}</Text>
              </Glass>
            </Pressable>
          </View>
        </View>
      </View>
    </GestureDetector>
  );
}
