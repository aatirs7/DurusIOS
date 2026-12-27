import { useEffect, useMemo } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";

import { useTheme } from "@/theme/useTheme";

/*
  A short fall of confetti for passing a memorization test (owner, 16 Dec),
  behind the card that says so (src/components/PassMoment.tsx). Kept quiet
  (owner, 18 Dec: calm, not a game): few, small pieces, mostly the app's blue
  and gold, a little see through, falling slowly. Plain views moved on the UI
  thread by one shared clock; nothing native, no glass. Each piece falls from
  above the top edge, drifting and turning, and fades out near the end.
  Reduce Motion: nothing is drawn.
*/

const PIECES = 30;
const MS = 3400;
/* How solid a piece is at its most. */
const SOLID = 0.8;

type Piece = { x: number; drift: number; delay: number; spin: number; w: number; h: number; color: string; fall: number };

function Bit({ p, t, height }: { p: Piece; t: SharedValue<number>; height: number }) {
  /* Numbers only into the worklet. */
  const { delay, fall, x: px, drift, spin } = p;
  const style = useAnimatedStyle(() => {
    const k = Math.max(0, Math.min(1, (t.value - delay) / (1 - delay)));
    const y = -40 + k * (height * fall + 40);
    const x = px + Math.sin(k * Math.PI * 2) * drift;
    return {
      opacity: k <= 0 ? 0 : k > 0.7 ? ((1 - k) / 0.3) * SOLID : SOLID,
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${k * spin}deg` }],
    };
  });
  return <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: p.w, height: p.h, borderRadius: 1.5, backgroundColor: p.color }, style]} />;
}

export function Confetti({ run }: { run: number }) {
  const still = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const { colors } = useTheme();
  const t = useSharedValue(0);
  const pieces = useMemo<Piece[]>(() => {
    const palette = [colors.saffron, colors.lapis, colors.saffron, colors.lapis, colors.verdigris];
    return Array.from({ length: PIECES }, (_, i) => ({
      x: Math.random() * width,
      drift: 10 + Math.random() * 22,
      delay: Math.random() * 0.25,
      spin: (Math.random() < 0.5 ? -1 : 1) * (160 + Math.random() * 320),
      w: 4 + Math.random() * 4,
      h: 7 + Math.random() * 5,
      color: palette[i % palette.length],
      fall: 0.55 + Math.random() * 0.4,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, width]);

  useEffect(() => {
    if (!run || still) return;
    t.value = 0;
    t.value = withDelay(80, withTiming(1, { duration: MS, easing: Easing.out(Easing.quad) }));
  }, [run, still, t]);

  if (!run || still) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Bit key={`${run}-${i}`} p={p} t={t} height={height} />
      ))}
    </View>
  );
}
