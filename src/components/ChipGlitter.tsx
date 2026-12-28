import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { useTheme } from "@/theme/useTheme";

/*
  Glitter round today's ayah until it has been opened (owner, 28 Dec: "make it
  like glitter or glow so it attracts people to click it"). A warm light behind
  the chip that swells and settles, and small stars that come and go at its
  edge. One clock runs all of it. Drawn behind and around the glass, never on
  it. Gold, so it is never taken for the ring of an ayah someone chose.
*/
const ROUND_MS = 4200;
/* Along the chip (0 to 1), above or below it, size, and when in the round it is brightest. */
const STARS: { x: number; y: number; r: number; at: number }[] = [
  { x: 0.05, y: -0.12, r: 6, at: 0.05 },
  { x: 0.27, y: 1.12, r: 4.5, at: 0.35 },
  { x: 0.46, y: -0.2, r: 5, at: 0.6 },
  { x: 0.68, y: 1.16, r: 6, at: 0.15 },
  { x: 0.84, y: -0.14, r: 4.5, at: 0.45 },
  { x: 0.985, y: 0.95, r: 5, at: 0.8 },
  { x: 0.015, y: 0.98, r: 4, at: 0.7 },
];

function Star({ star, clock, color }: { star: (typeof STARS)[number]; clock: SharedValue<number>; color: string }) {
  const { at } = star;
  const st = useAnimatedStyle(() => {
    /* How far from its brightest, round the clock. */
    const d = Math.abs(((clock.value - at + 1.5) % 1) - 0.5);
    const k = Math.max(0, 1 - d / 0.2);
    return { opacity: k, transform: [{ scale: 0.4 + 0.6 * k }, { rotate: `${45 * (1 - k)}deg` }] };
  });
  const d = star.r * 2;
  return (
    <Animated.View style={[{ position: "absolute", left: `${star.x * 100}%`, top: `${star.y * 100}%`, width: d, height: d, marginLeft: -star.r, marginTop: -star.r }, st]}>
      <Svg width={d} height={d} viewBox="-10 -10 20 20">
        <Path d="M0 -10Q1.4 -1.4 10 0Q1.4 1.4 0 10Q-1.4 1.4 -10 0Q-1.4 -1.4 0 -10Z" fill={color} />
      </Svg>
    </Animated.View>
  );
}

/* `on`: the screen is in sight. `glow`: false where the chip already has a ring of its own. */
export function ChipGlitter({ on, glow = true, radius }: { on: boolean; glow?: boolean; radius: number }) {
  const theme = useTheme();
  const still = useReducedMotion();
  const clock = useSharedValue(0.1);
  useEffect(() => {
    if (still || !on) return;
    clock.value = 0;
    clock.value = withRepeat(withTiming(1, { duration: ROUND_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(clock);
  }, [still, on, clock]);
  const light = useAnimatedStyle(() => ({ opacity: 0.55 + 0.4 * Math.sin(clock.value * Math.PI * 2) }));
  const color = theme.colors.saffron;
  return (
    <View testID="chip-glitter" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {glow ? (
        <Animated.View
          style={[
            { position: "absolute", top: -1.5, bottom: -1.5, left: -1.5, right: -1.5, borderRadius: radius, borderWidth: 1.5, borderColor: color, shadowColor: color, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
            light,
          ]}
        />
      ) : null}
      {STARS.map((x, k) => (
        <Star key={k} star={x} clock={clock} color={color} />
      ))}
    </View>
  );
}
