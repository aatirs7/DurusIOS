import { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { Easing, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { useTheme } from "@/theme/useTheme";

import { GlassGrid, PAGES, SkyLayer } from "./Garden";
import { Meadow } from "./Hybrid";

/*
  The garden behind the onboarding's question steps (your name, what you have
  memorized, reminders, sign in, your map), so the whole first run keeps the
  welcome's look (owner, 13 Dec).

  The text on these steps is the app's own ink, so the sky follows the theme:
  in light mode it keeps walking the day (`hour` 0 to 3, the light skies), in
  dark mode it is the night sky. A low meadow, already grown, sits at the foot.
*/
export function FlowerBackdrop({ hour }: { hour: number }) {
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
      <Meadow page={4} short={0.32} still={still} />
      <GlassGrid w={w} h={h} />
    </View>
  );
}
