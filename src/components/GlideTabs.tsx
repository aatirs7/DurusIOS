import { useEffect, useRef, useState, type Ref } from "react";
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, { interpolate, interpolateColor, runOnJS, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from "react-native-reanimated";

import { Glass, GlassLens } from "@/components/Glass";
import { RADIUS, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  A small row of tabs whose highlight moves like the system tab bar's (owner,
  17 Dec: "the same liquid glass animation" on Progress). It follows `at`, the
  place in the pager: 1.5 is half way from the second to the third. While it
  moves it is a drop of clear glass, larger than its resting pill and drawn
  out along the way; at rest it is the plain tint again. Without Liquid Glass
  the tint simply glides.

  The drop sits over the bar, never inside it, and only moves by transform:
  glass is never faded (src/components/Glass.tsx). The names are on top, so
  they stay sharp.
*/

const useStyles = makeStyles(() => ({
  wrap: { alignSelf: "center" },
  bar: { ...StyleSheet.absoluteFillObject, borderRadius: RADIUS.pill, overflow: "hidden" },
  row: { flexDirection: "row", padding: 3 },
  item: { paddingVertical: 7, paddingHorizontal: space(1.5) },
  pill: { position: "absolute", left: 0, top: 3, bottom: 3, borderRadius: RADIUS.pill },
}));

export function GlideTabs({ labels, page, at, onPress, barRef }: { labels: readonly string[]; page: number; at: SharedValue<number>; onPress: (i: number) => void; barRef?: Ref<View> }) {
  const s = useStyles();
  const theme = useTheme();
  /* Each name's place, measured; zeros until then. */
  const xs = useSharedValue<number[]>(labels.map(() => 0));
  const ws = useSharedValue<number[]>(labels.map(() => 0));
  const steps = labels.map((_, i) => i);
  const measure = (i: number) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    xs.value = xs.value.map((v, k) => (k === i ? x : v));
    ws.value = ws.value.map((v, k) => (k === i ? width : v));
  };
  const [moving, setMoving] = useState(false);
  /* 1 while it travels; a tab passed on the way to another does not set it down. */
  const lift = useSharedValue(0);
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const still = useReducedMotion();
  const travel = (now: boolean) => {
    clearTimeout(rest.current);
    const set = () => {
      setMoving(now);
      lift.value = still ? 0 : withSpring(now ? 1 : 0, { damping: 14, stiffness: 220 });
    };
    if (now) set();
    else rest.current = setTimeout(set, 70);
  };
  useEffect(() => () => clearTimeout(rest.current), []);
  useAnimatedReaction(
    () => Math.abs(at.value - Math.round(at.value)) > 0.02,
    (now, was) => {
      if (was !== null && now !== was) runOnJS(travel)(now);
    },
  );
  const place = useAnimatedStyle(() => {
    const w = interpolate(at.value, steps, ws.value, "clamp");
    /* 0 on a name, 1 half way between two. */
    const off = Math.sin(Math.PI * Math.abs(at.value - Math.floor(at.value)));
    return {
      width: w,
      transform: [{ translateX: interpolate(at.value, steps, xs.value, "clamp") }, { scaleX: 1 + lift.value * (0.08 + 0.12 * off) }, { scaleY: 1 + 0.2 * lift.value }],
    };
  });
  return (
    <View ref={barRef} collapsable={false} style={s.wrap}>
      <Glass style={s.bar} />
      <Animated.View pointerEvents="none" style={[s.pill, place]}>
        <GlassLens on={moving} style={[StyleSheet.absoluteFill, { borderRadius: RADIUS.pill }]} rest={theme.colors.lapisWash} />
      </Animated.View>
      <View style={s.row}>
        {labels.map((label, i) => (
          <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: page === i }} onPress={() => onPress(i)} onLayout={measure(i)} style={s.item}>
            <Name label={label} i={i} at={at} on={theme.colors.lapis} off={theme.colors.inkSoft} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Name({ label, i, at, on, off }: { label: string; i: number; at: SharedValue<number>; on: string; off: string }) {
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(Math.min(1, Math.abs(at.value - i)), [0, 1], [on, off]) }));
  return <Animated.Text style={[{ fontFamily: FONTS.uiRegular, fontSize: 13, lineHeight: 17 }, ink]}>{label}</Animated.Text>;
}
