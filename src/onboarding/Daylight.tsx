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
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

/*
  Daylight: the welcome pages as one day of prayer (an experiment, the
  owner's ask, 13 Dec 2026, after an "adaptive welcome screen" seen on X).
  Each page is a prayer time, Fajr to Isha, and the sky moves with it: the
  colours shift, the sun climbs and sets, and soft light drifts behind the
  words. Our own take on the idea, not a copy of that design.

  Replaces the five page Story while ONBOARDING_LOOK is "daylight" in
  src/app/onboarding.tsx. The original is kept: set it back to "story", or
  see the git tag onboarding-original.

  Under Reduce Motion nothing drifts and the sky changes without a glide.
*/

type Sky = { top: string; mid: string; low: string; ink: string; soft: string; sun: string; glow: string; sunX: number; sunY: number; moon?: boolean };

/* Sun positions are fractions of the screen; Isha has the moon instead. */
const PAGES: { time: string; title: string; line: string; sky: Sky }[] = [
  {
    time: "Fajr",
    title: "Begin with\nthe Quran.",
    line: "Search a surah, an ayah, a topic or how you feel. Durus finds the ayahs.",
    sky: { top: "#5B6A9A", mid: "#B79BB8", low: "#F2C7B0", ink: "#1E2440", soft: "#3A4166", sun: "#FFE3C4", glow: "#F7B79A", sunX: 0.72, sunY: 0.86 },
  },
  {
    time: "Dhuhr",
    title: "Read every\nword.",
    line: "Press and hold any ayah for each word, its reading and its meaning, and hear it.",
    sky: { top: "#8EB6E0", mid: "#C9DDEE", low: "#F4EFE3", ink: "#1C2A44", soft: "#41506B", sun: "#FFF8E6", glow: "#FFF1C9", sunX: 0.62, sunY: 0.2 },
  },
  {
    time: "Asr",
    title: "See what\nyou carry.",
    line: "Your memorization as a ring, a wall of every ayah, each juz and your week.",
    sky: { top: "#9DB3CF", mid: "#E7D3B0", low: "#F1B97F", ink: "#2A2418", soft: "#5A4A33", sun: "#FFE8B8", glow: "#F6C77F", sunX: 0.3, sunY: 0.46 },
  },
  {
    time: "Maghrib",
    title: "Learn its\nArabic.",
    line: "The Quran's most common words, brought back just before you forget them.",
    sky: { top: "#3D3F78", mid: "#B0628A", low: "#F39A6B", ink: "#FFF4EA", soft: "#F6D9CB", sun: "#FFC48F", glow: "#F07E63", sunX: 0.2, sunY: 0.88 },
  },
  {
    time: "Isha",
    title: "Build\nbarakah.",
    line: "Fajr, the morning and evening adhkar, your daily portion and the five prayers.",
    sky: { top: "#0D1430", mid: "#1D2652", low: "#38407A", ink: "#F1F0FA", soft: "#B9BDE0", sun: "#F4F1E4", glow: "#8F98D8", sunX: 0.74, sunY: 0.18, moon: true },
  },
];

/* One sky, drawn whole; the pages cross-fade between them. Behind everything, never under glass. */
function SkyLayer({ sky, i, at, w, h }: { sky: Sky; i: number; at: SharedValue<number>; w: number; h: number }) {
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(at.value - i)) }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={`sky${i}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky.top} />
            <Stop offset="0.55" stopColor={sky.mid} />
            <Stop offset="1" stopColor={sky.low} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill={`url(#sky${i})`} />
      </Svg>
    </Animated.View>
  );
}

/* A soft light: a radial gradient that fades to nothing, so it reads as blurred. */
function Light({ color, size, x, y, drift, still, delay = 0 }: { color: string; size: number; x: number; y: number; drift: number; still: boolean; delay?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    t.value = withRepeat(withTiming(1, { duration: 9000 + delay, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [still, t, delay]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: (t.value - 0.5) * drift }, { translateY: (0.5 - t.value) * drift * 0.6 }] }));
  const id = `l${Math.round(x)}${Math.round(y)}${Math.round(size)}`;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size }, move]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.55} />
            <Stop offset="0.5" stopColor={color} stopOpacity={0.22} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/* The sun (or the moon at Isha), gliding to each page's place in the sky. */
function Sun({ page, w, h, still }: { page: number; w: number; h: number; still: boolean }) {
  const sky = PAGES[page].sky;
  const x = useSharedValue(sky.sunX * w);
  const y = useSharedValue(sky.sunY * h);
  useEffect(() => {
    const cfg = { duration: still ? 0 : 1400, easing: Easing.inOut(Easing.cubic) };
    x.value = withTiming(sky.sunX * w, cfg);
    y.value = withTiming(sky.sunY * h, cfg);
  }, [sky.sunX, sky.sunY, w, h, still, x, y]);
  const R = 260;
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - R / 2 }, { translateY: y.value - R / 2 }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: R, height: R }, place]}>
      <Svg width={R} height={R}>
        <Defs>
          <RadialGradient id={`sun${page}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={sky.sun} stopOpacity={1} />
            <Stop offset="0.16" stopColor={sky.sun} stopOpacity={0.95} />
            <Stop offset="0.24" stopColor={sky.glow} stopOpacity={0.45} />
            <Stop offset="1" stopColor={sky.glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={R / 2} cy={R / 2} r={R / 2} fill={`url(#sun${page})`} />
        {sky.moon ? <Circle cx={R / 2 + 14} cy={R / 2 - 8} r={R * 0.075} fill={PAGES[page].sky.mid} /> : null}
      </Svg>
    </Animated.View>
  );
}

/* A few stars for Isha, fading in with the night. */
function Stars({ at, w, h }: { at: SharedValue<number>; w: number; h: number }) {
  const show = useAnimatedStyle(() => ({ opacity: Math.max(0, at.value - 3) }));
  const pts = [
    [0.12, 0.08], [0.3, 0.14], [0.5, 0.06], [0.86, 0.1], [0.62, 0.22], [0.18, 0.3], [0.92, 0.32], [0.42, 0.34], [0.7, 0.4], [0.08, 0.46],
  ];
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, show]}>
      <Svg width={w} height={h}>
        {pts.map(([px, py], i) => (
          <Circle key={i} cx={px * w} cy={py * h} r={i % 3 === 0 ? 1.6 : 1} fill="#FFFFFF" opacity={i % 2 ? 0.7 : 0.45} />
        ))}
      </Svg>
    </Animated.View>
  );
}

export function Daylight({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const still = useReducedMotion();
  const [page, setPage] = useState(0);
  const at = useSharedValue(0);
  const done = useRef(false);
  const sky = PAGES[page].sky;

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
    at.value = withTiming(page, { duration: still ? 0 : 1100, easing: Easing.inOut(Easing.cubic) });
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

  const last = page === PAGES.length - 1;

  return (
    <GestureDetector gesture={swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].sky.top }}>
        {PAGES.map((p, i) => (
          <SkyLayer key={p.time} sky={p.sky} i={i} at={at} w={w} h={h} />
        ))}
        <Stars at={at} w={w} h={h} />
        <Sun page={page} w={w} h={h} still={still} />
        {/* Soft light drifting behind the words. Fixed pale colours, so nothing snaps; the sky beneath gives the hour. */}
        <Light color="#FFE9D2" size={w * 1.1} x={w * 0.85} y={h * 0.62} drift={40} still={still} />
        <Light color="#FFFFFF" size={w * 0.8} x={w * 0.15} y={h * 0.78} drift={30} still={still} delay={2500} />
        <Light color="#EFE3FF" size={w * 0.9} x={w * 0.5} y={h * 0.3} drift={24} still={still} delay={5000} />

        <View style={{ flex: 1, paddingTop: insets.top + space(1.5), paddingBottom: insets.bottom + space(2), paddingHorizontal: MARGIN }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 12, letterSpacing: 2.4, color: sky.soft }}>{PAGES[page].time.toUpperCase()}</Text>
            {!last ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Skip" onPress={onDone} hitSlop={10}>
                <Glass interactive style={{ borderRadius: 18, paddingHorizontal: space(1.75), height: 34, justifyContent: "center", overflow: "hidden" }}>
                  <Text variant="label" style={{ color: sky.ink }}>
                    Skip
                  </Text>
                </Glass>
              </Pressable>
            ) : (
              <View style={{ height: 34 }} />
            )}
          </View>

          {/* The words of the hour, re-entering softly on each page. */}
          <Animated.View key={page} entering={still ? undefined : FadeIn.duration(700).easing(Easing.out(Easing.cubic))} style={{ marginTop: space(4), gap: space(1.5) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 40, lineHeight: 46, letterSpacing: -0.6, color: sky.ink }}>{PAGES[page].title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 17, lineHeight: 24, color: sky.soft, maxWidth: 320 }}>{PAGES[page].line}</Text>
          </Animated.View>

          <View style={{ flex: 1 }} />

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: PAGES.length, now: page + 1 }} style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              {PAGES.map((p, i) => (
                <View key={p.time} style={{ width: i === page ? 22 : 6, height: 6, borderRadius: 3, backgroundColor: sky.ink, opacity: i === page ? 0.9 : 0.35 }} />
              ))}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={last ? "Begin" : "Next"} onPress={() => go(page + 1)} hitSlop={8}>
              <Glass interactive style={{ borderRadius: 26, paddingHorizontal: space(3), height: 52, justifyContent: "center", overflow: "hidden" }}>
                <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 17, color: sky.ink }}>{last ? "Begin" : "Next"}</Text>
              </Glass>
            </Pressable>
          </View>
        </View>
      </View>
    </GestureDetector>
  );
}
