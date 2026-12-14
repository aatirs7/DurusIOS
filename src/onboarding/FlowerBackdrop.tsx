import { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { Easing, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { useTheme } from "@/theme/useTheme";

import { GlassGrid, PAGES, SkyLayer } from "./Garden";
import { Meadow } from "./Hybrid";
import { Petal } from "./Quiet";

/*
  The garden behind the onboarding's question steps (your name, what you have
  memorized, reminders, sign in, your map), so the whole first run keeps the
  welcome's look (owner, 13 Dec).

  The text on these steps is the app's own ink, so the sky follows the theme:
  in light mode it keeps walking the day (`hour` 0 to 3, the light skies), in
  dark mode it is the night sky. Petals drift down it, and a low meadow,
  already grown, sits at the foot.
*/
/* `count`: how many flowers stand in the meadow (one per surah chosen on the hifz step); `tall` grows them higher. */
export function FlowerBackdrop({ hour, count, tall }: { hour: number; count?: number; tall?: boolean }) {
  const theme = useTheme();
  const still = useReducedMotion();
  const { width: w, height: h } = useWindowDimensions();
  const target = theme.dark ? PAGES.length - 1 : Math.max(0, Math.min(3, hour));
  const at = useSharedValue(target);
  useEffect(() => {
    at.value = withTiming(target, { duration: still ? 0 : 900, easing: Easing.inOut(Easing.cubic) });
  }, [target, still, at]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: PAGES[target].top }]}>
      {PAGES.map((x, i) => (
        <SkyLayer key={x.key} p={x} i={i} at={at} w={w} h={h} />
      ))}
      {/* Petals drift down through the empty sky above the questions (owner: too empty at the top and middle). */}
      {still ? null : Array.from({ length: 12 }, (_, k) => <Petal key={k} k={k} w={w} h={h} />)}
      <Meadow page={4} count={count} short={tall ? 0.6 : 0.32} still={still} />
      <GlassGrid w={w} h={h} />
    </View>
  );
}
