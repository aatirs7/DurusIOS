import { useState, type Ref } from "react";
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type ScrollView } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { Easing, interpolate, interpolateColor, runOnJS, scrollTo, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type AnimatedRef, type SharedValue } from "react-native-reanimated";

import { Glass, GlassLens } from "@/components/Glass";
import { RADIUS, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  A small row of tabs whose highlight moves like the system tab bar's (owner,
  17 Dec: "the same liquid glass animation" on Progress). It follows `at`, the
  place in the pager: 1.5 is half way from the second to the third. At rest it
  is a plain tint under the name. Touched, or on the way anywhere, a drop of
  clear glass rises over the names and bends them as it passes, then settles
  back into the tint. The highlight can be dragged too, and takes the pages
  with it.

  All of it runs on the UI thread. Before, the glass was switched on from JS
  as it set off, and was seen only on the longest trip (owner, 17 Dec). Now it
  is always glass, waiting out of sight, and only moves by transform: glass is
  never faded (src/components/Glass.tsx).
*/

const useStyles = makeStyles(() => ({
  wrap: { alignSelf: "center" },
  bar: { ...StyleSheet.absoluteFillObject, borderRadius: RADIUS.pill, overflow: "hidden" },
  row: { flexDirection: "row", padding: 3 },
  item: { paddingVertical: 7, paddingHorizontal: space(1.5) },
  pill: { position: "absolute", left: 0, top: 3, bottom: 3, borderRadius: RADIUS.pill },
}));

/* Where the drop waits: far enough to be off any screen. */
const AWAY = 4000;

export function GlideTabs({
  labels,
  page,
  at,
  onPress,
  pager,
  pageW,
  onPage,
  barRef,
}: {
  labels: readonly string[];
  page: number;
  at: SharedValue<number>;
  onPress: (i: number) => void;
  /* The pages the highlight takes with it when dragged, and how wide one is. */
  pager: AnimatedRef<ScrollView>;
  pageW: SharedValue<number>;
  onPage: (i: number) => void;
  barRef?: Ref<View>;
}) {
  const s = useStyles();
  const theme = useTheme();
  const still = useReducedMotion();
  /* Each name's place, measured; zeros until then. */
  const xs = useSharedValue<number[]>(labels.map(() => 0));
  const ws = useSharedValue<number[]>(labels.map(() => 0));
  /* Glass first laid out with no width may never draw: it is put in once the names are measured. */
  const [seen, setSeen] = useState(0);
  const steps = labels.map((_, i) => i);
  const last = labels.length - 1;
  const measure = (i: number) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    xs.value = xs.value.map((v, k) => (k === i ? x : v));
    ws.value = ws.value.map((v, k) => (k === i ? width : v));
    setSeen((n) => n | (1 << i));
  };
  const measured = seen === (1 << labels.length) - 1;

  /* A finger on the row, and how far the drop has risen: 0 at rest, 1 up. */
  const pressed = useSharedValue(false);
  /* Apart from a press: a drag that begins ends the press under it. */
  const dragged = useSharedValue(false);
  /* When a drag last moved or ended: letting go is not a tap on the name it began on. */
  const draggedAt = useSharedValue(0);
  const lift = useSharedValue(0);
  useAnimatedReaction(
    () => pressed.value || dragged.value || Math.abs(at.value - Math.round(at.value)) > 0.01,
    (up, was) => {
      if (up === was || still) return;
      /* Up at once; down a moment after it arrives, so a short trip is seen and a tab passed on the way does not set it down. */
      lift.value = up ? withTiming(1, { duration: 140, easing: Easing.out(Easing.quad) }) : withDelay(160, withTiming(0, { duration: 260, easing: Easing.inOut(Easing.quad) }));
    },
  );

  const from = useSharedValue(0);
  const drag = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-24, 24])
    .onStart(() => {
      "worklet";
      dragged.value = true;
      from.value = at.value;
    })
    .onUpdate((e) => {
      "worklet";
      const centres = xs.value.map((x, i) => x + ws.value[i] / 2);
      const x = interpolate(from.value, steps, centres, "clamp") + e.translationX;
      scrollTo(pager, interpolate(x, centres, steps, "clamp") * pageW.value, 0, false);
    })
    .onFinalize((e, done) => {
      "worklet";
      if (dragged.value) draggedAt.value = Date.now();
      dragged.value = false;
      if (!done) return;
      const to = Math.max(0, Math.min(last, Math.round(at.value + Math.max(-0.4, Math.min(0.4, e.velocityX / 1500)))));
      scrollTo(pager, to * pageW.value, 0, true);
      runOnJS(onPage)(to);
    });

  const place = useAnimatedStyle(() => ({
    width: interpolate(at.value, steps, ws.value, "clamp"),
    transform: [{ translateX: interpolate(at.value, steps, xs.value, "clamp") }],
  }));
  const tint = useAnimatedStyle(() => ({ opacity: 1 - lift.value }));
  const drop = useAnimatedStyle(() => {
    /* 0 on a name, 1 half way between two: drawn out along the way. */
    const off = Math.sin(Math.PI * Math.abs(at.value - Math.floor(at.value)));
    const up = lift.value;
    return { transform: [{ translateY: up > 0.02 ? 0 : AWAY }, { scaleX: 0.7 + up * (0.42 + 0.1 * off) }, { scaleY: 0.7 + 0.6 * up }] };
  });
  return (
    <GestureDetector gesture={drag}>
      <View ref={barRef} collapsable={false} style={s.wrap}>
        <Glass style={s.bar} />
        <Animated.View pointerEvents="none" style={[s.pill, place]}>
          <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: RADIUS.pill, backgroundColor: theme.colors.lapisWash }, tint]} />
        </Animated.View>
        <View style={s.row}>
          {labels.map((label, i) => (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: page === i }}
              onPressIn={() => {
                pressed.value = true;
              }}
              onPressOut={() => {
                pressed.value = false;
              }}
              onPress={() => {
                if (!dragged.value && Date.now() - draggedAt.value > 300) onPress(i);
              }}
              onLayout={measure(i)}
              style={s.item}
            >
              <Name label={label} i={i} at={at} on={theme.colors.lapis} off={theme.colors.inkSoft} />
            </Pressable>
          ))}
        </View>
        {measured && !still ? (
          <Animated.View pointerEvents="none" style={[s.pill, place]}>
            <Animated.View style={[StyleSheet.absoluteFill, drop]}>
              <GlassLens style={[StyleSheet.absoluteFill, { borderRadius: RADIUS.pill }]} />
            </Animated.View>
          </Animated.View>
        ) : null}
      </View>
    </GestureDetector>
  );
}

function Name({ label, i, at, on, off }: { label: string; i: number; at: SharedValue<number>; on: string; off: string }) {
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(Math.min(1, Math.abs(at.value - i)), [0, 1], [on, off]) }));
  return <Animated.Text style={[{ fontFamily: FONTS.uiRegular, fontSize: 13, lineHeight: 17 }, ink]}>{label}</Animated.Text>;
}
